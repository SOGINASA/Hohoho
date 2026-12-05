"""
Основа бота: контекст одного сообщения, состояние диалога, вызовы API и клавиатуры.

Бот — ещё один клиент того же REST API: запросы выполняются внутри процесса с токеном
пользователя. Права, анонимность и проверки ввода живут в одном месте, в routes/.
"""
from datetime import timedelta

from flask import current_app
from flask_jwt_extended import create_access_token

from models import db, BotSession, utcnow
from services import telegram

TEXT_LIMIT = 4000

# Брошенный диалог забывается: иначе фраза, написанная через день, ушла бы в чат
STATE_TTL = timedelta(minutes=30)

# Обработчики кнопок (data = "имя:арг1:арг2") и шагов диалога (текст или фото)
CALLBACKS = {}
KEEP_STATE = set()
STEPS = {}
PHOTO_STEPS = set()


def on_callback(name, keep_state=False):
    """Кнопка. Обычно прерывает начатый диалог; keep_state — кнопка внутри него."""
    def register(handler):
        CALLBACKS[name] = handler
        if keep_state:
            KEEP_STATE.add(name)
        return handler
    return register


def on_step(name, photo=False):
    def register(handler):
        STEPS[name] = handler
        if photo:
            PHOTO_STEPS.add(name)
        return handler
    return register


class ApiFailed(Exception):
    """API отказал. message показывается пользователю."""

    def __init__(self, status, message, code=None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.code = code


def button(text, data):
    return {'text': text, 'callback_data': data}


def link_button(text, url):
    return {'text': text, 'url': url}


def split_text(text, limit=TEXT_LIMIT):
    """Telegram не принимает сообщения длиннее 4096 символов: режем по строкам."""
    parts, current = [], ''
    for line in text.split('\n'):
        while len(line) > limit:
            parts, current = parts + ([current] if current else []) + [line[:limit]], ''
            line = line[limit:]
        candidate = f'{current}\n{line}' if current else line
        if len(candidate) > limit:
            parts.append(current)
            current = line
        else:
            current = candidate
    if current:
        parts.append(current)
    return parts


def send(chat_id, text, keyboard=None):
    """Простой текст без разметки: имена и сообщения людей ничего не сломают."""
    parts = split_text(text) or ['…']
    for index, part in enumerate(parts):
        payload = {'chat_id': chat_id, 'text': part, 'link_preview_options': {'is_disabled': True}}
        if keyboard and index == len(parts) - 1:
            payload['reply_markup'] = {'inline_keyboard': keyboard}
        telegram.call('sendMessage', payload)


class Context:
    """Один апдейт от одного человека в личном чате."""

    def __init__(self, chat_id, sender, message_id=None, text='', photo_id=None):
        self.chat_id = chat_id
        self.sender = sender
        self.telegram_id = str(sender['id'])
        self.message_id = message_id
        self.text = text
        self.photo_id = photo_id

    # ── Пользователь ──────────────────────────────────────────
    def user(self):
        """Аккаунт этого Telegram. Первый заход — регистрация (ТЗ: вход через Telegram)."""
        return telegram.find_or_create_user(self.sender)

    # ── Состояние диалога ─────────────────────────────────────
    def state(self):
        row = db.session.get(BotSession, self.telegram_id)
        if not row or row.user_id != self.user().id or row.updated_at < utcnow() - STATE_TTL:
            return None, {}
        return row.step, dict(row.data or {})

    def set_state(self, step, **data):
        user_id = self.user().id
        row = db.session.get(BotSession, self.telegram_id)
        if not row:
            row = BotSession(telegram_id=self.telegram_id)
            db.session.add(row)
        row.user_id, row.step, row.data, row.updated_at = user_id, step, data, utcnow()
        db.session.commit()

    def clear_state(self):
        BotSession.query.filter_by(telegram_id=self.telegram_id).delete()
        db.session.commit()

    # ── API ───────────────────────────────────────────────────
    def api(self, method, path, json=None, form=None):
        user = self.user()
        token = create_access_token(identity=str(user.id), additional_claims={'ver': user.token_version})
        # Не держим транзакцию, пока внутренний запрос пишет в ту же базу
        db.session.commit()
        app = current_app._get_current_object()
        with app.app_context():  # своя сессия базы и свой g, как у настоящего запроса
            response = app.test_client().open(
                f'/api{path}', method=method, json=json, data=form,
                headers={'Authorization': f'Bearer {token}'},
            )
        db.session.expire_all()
        body = response.get_json(silent=True) or {}
        if response.status_code >= 400:
            raise ApiFailed(response.status_code, body.get('error') or 'Что-то пошло не так', body.get('code'))
        return body

    # ── Ответы ────────────────────────────────────────────────
    def send(self, text, keyboard=None):
        send(self.chat_id, text, keyboard)
