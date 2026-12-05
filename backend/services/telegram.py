"""Telegram: API бота, вход через Telegram, привязка аккаунта и получение апдейтов."""
import hashlib
import hmac
import json
import logging
import time
import uuid
import urllib.error
import urllib.request
from urllib.parse import parse_qsl

from flask import current_app
from sqlalchemy.exc import IntegrityError

from models import db, TelegramLinkToken, User, utcnow
from utils.validation import clean

log = logging.getLogger(__name__)

INIT_DATA_MAX_AGE = 24 * 3600
NAME_LIMIT = 60


class AccountDisabled(Exception):
    pass


class FileTooBig(Exception):
    pass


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


def _open(method, request, timeout):
    try:
        return urllib.request.urlopen(request, timeout=timeout)
    except urllib.error.HTTPError as error:
        # В тексте ошибки urllib есть URL с токеном бота — наружу и в логи его не выпускаем
        raise RuntimeError(f'Telegram {method}: HTTP {error.code}') from None


def _api(method, body, content_type, timeout):
    token = current_app.config['TELEGRAM_BOT_TOKEN']
    request = urllib.request.Request(
        f'https://api.telegram.org/bot{token}/{method}', data=body,
        headers={'Content-Type': content_type},
    )
    with _open(method, request, timeout) as response:
        return json.load(response).get('result')


def call(method, payload, timeout=15):
    return _api(method, json.dumps(payload).encode(), 'application/json', timeout)


def send_photo(chat_id, image, caption=''):
    """Картинка из нашей базы: отдаём байты, публичный адрес не нужен."""
    boundary = uuid.uuid4().hex
    parts = [
        f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
        for name, value in (('chat_id', chat_id), ('caption', caption[:1024]))
    ]
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="photo"; filename="photo.jpg"\r\n'
                 'Content-Type: image/jpeg\r\n\r\n'.encode() + image + f'\r\n--{boundary}--\r\n'.encode())
    return _api('sendPhoto', b''.join(parts), f'multipart/form-data; boundary={boundary}', 30)


def download_file(file_id, limit):
    """Байты присланного боту файла, не больше limit."""
    path = call('getFile', {'file_id': file_id})['file_path']
    token = current_app.config['TELEGRAM_BOT_TOKEN']
    with _open('download', f'https://api.telegram.org/file/bot{token}/{path}', 30) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise FileTooBig()
    return data


def find_or_create_user(tg_user):
    """
    Аккаунт по подтверждённому Telegram (из апдейта бота или подписанной initData).
    Нового пользователя регистрирует. Коммитит.
    """
    telegram_id = str(tg_user['id'])
    user = User.query.filter_by(telegram_id=telegram_id).first()
    if not user:
        name = ' '.join(filter(None, [clean(tg_user.get('first_name'), 40), clean(tg_user.get('last_name'), 40)]))
        user = User(full_name=name[:NAME_LIMIT] or 'Санта', telegram_id=telegram_id,
                    notification_channel='telegram', is_verified=True, last_login=utcnow())
        db.session.add(user)
        try:
            db.session.commit()
        except IntegrityError:  # бот и Mini App зарегистрировали одновременно
            db.session.rollback()
            user = User.query.filter_by(telegram_id=telegram_id).one()
    if not user.is_active:
        raise AccountDisabled()
    return user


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
    import bot  # здесь, а не наверху: бот сам пользуется этим модулем
    bot.handle_update(update)


def poll(app, stop):
    """Long polling: публичный адрес для вебхука не нужен. Запускать только в одном процессе."""
    import bot
    offset = 0
    ready = False
    while not stop.is_set():
        try:
            with app.app_context():
                if not ready:
                    bot.setup()
                    ready = True
                updates = call('getUpdates', {'offset': offset, 'timeout': 25,
                                              'allowed_updates': ['message', 'callback_query']},
                               timeout=35) or []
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
