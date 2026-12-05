"""Telegram: проверка входа из Mini App, привязка аккаунта через /start и отправка сообщений."""
import hashlib
import hmac
import json
import logging
import time
import urllib.error
import urllib.request
from urllib.parse import parse_qsl

from flask import current_app

from models import db, TelegramLinkToken, User, utcnow

log = logging.getLogger(__name__)

INIT_DATA_MAX_AGE = 24 * 3600


def verify_init_data(init_data, bot_token, now=None):
    """
    Проверка подписи Telegram.WebApp.initData. Возвращает dict пользователя или None.
    https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    """
    if not init_data or not bot_token:
        return None
    fields = dict(parse_qsl(init_data, keep_blank_values=True))
    received = fields.pop('hash', None)
    if not received:
        return None
    check_string = '\n'.join(f'{key}={fields[key]}' for key in sorted(fields))
    secret = hmac.new(b'WebAppData', bot_token.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected.encode(), received.encode()):
        return None
    try:
        if (now or time.time()) - int(fields.get('auth_date', '0')) > INIT_DATA_MAX_AGE:
            return None
        user = json.loads(fields.get('user', 'null'))
    except (ValueError, TypeError):
        return None
    return user if isinstance(user, dict) and isinstance(user.get('id'), int) else None


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def call(method, payload, timeout=15):
    token = current_app.config['TELEGRAM_BOT_TOKEN']
    request = urllib.request.Request(
        f'https://api.telegram.org/bot{token}/{method}',
        data=json.dumps(payload).encode(),
        headers={'Content-Type': 'application/json'},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.load(response).get('result')
    except urllib.error.HTTPError as error:
        # В тексте ошибки urllib есть URL с токеном бота — наружу и в логи его не выпускаем
        raise RuntimeError(f'Telegram {method}: HTTP {error.code}') from None


def send_message(chat_id, text):
    call('sendMessage', {'chat_id': chat_id, 'text': text})


def link_account(token, telegram_id):
    """Привязать Telegram по токену из /start. True — получилось."""
    row = db.session.get(TelegramLinkToken, token_hash(token))
    if not row or row.expires_at < utcnow():
        return False
    user = db.session.get(User, row.user_id)
    if not user or not user.is_active:
        return False
    # Один Telegram — один аккаунт: с прежнего снимаем привязку
    for other in User.query.filter(User.telegram_id == str(telegram_id), User.id != user.id).all():
        other.telegram_id = None
        if other.notification_channel == 'telegram':
            other.notification_channel = 'email'
    db.session.flush()
    user.telegram_id = str(telegram_id)
    db.session.delete(row)
    db.session.commit()
    return True


def handle_update(update):
    message = update.get('message') or {}
    chat = message.get('chat') or {}
    sender = message.get('from') or {}
    words = (message.get('text') or '').split()
    if chat.get('type') != 'private' or not words or words[0] != '/start' or 'id' not in sender:
        return
    if len(words) > 1:
        linked = link_account(words[1], sender['id'])
        reply = ('Готово, Telegram подключён. Вернись в приложение.' if linked
                 else 'Ссылка устарела. Получи новую в профиле приложения.')
    else:
        reply = 'Это бот «Тайного Санты». Подключить уведомления можно в профиле приложения.'
        app_url = current_app.config.get('PUBLIC_APP_URL')
        if app_url:
            reply = f'{reply}\n{app_url}'
    send_message(chat['id'], reply)


def poll(app, stop):
    """Long polling: публичный адрес для вебхука не нужен. Запускать только в одном процессе."""
    offset = 0
    while not stop.is_set():
        try:
            with app.app_context():
                updates = call('getUpdates', {'offset': offset, 'timeout': 25,
                                              'allowed_updates': ['message']}, timeout=35) or []
                for update in updates:
                    offset = update['update_id'] + 1
                    try:
                        handle_update(update)
                    except Exception:
                        db.session.rollback()
                        log.exception('Ошибка обработки сообщения бота')
        except Exception as error:
            log.warning('Telegram polling: %s', error)
            stop.wait(5)
