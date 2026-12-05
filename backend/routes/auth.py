from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, create_refresh_token, jwt_required
from sqlalchemy.exc import IntegrityError

from models import db, User, TelegramLinkToken, utcnow
from services import accounts, images, telegram
from utils.access import me
from utils.errors import ApiError, conflict, invalid
from utils.validation import clean, json_body
from datetime import timedelta
import re
import secrets

auth_bp = Blueprint('auth', __name__)

NAME_LIMIT = 60
PASSWORD_LIMIT = 128
AVATAR_MAX_BYTES = 2 * 1024 * 1024
LINK_TTL = timedelta(minutes=10)


def validate_email(email):
    """Валидация email"""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return len(email) <= 120 and bool(re.match(pattern, email))


def validate_nickname(nickname):
    """Валидация никнейма: 3-20 символов, буквы, цифры, точки, подчёркивания, дефисы"""
    pattern = r'^[a-zA-Z0-9._-]{3,20}$'
    return bool(re.match(pattern, nickname))


def is_email(identifier):
    """Проверяет, является ли identifier email-ом"""
    return '@' in identifier and '.' in identifier


def read_password(data, key='password'):
    value = data.get(key)
    return value if isinstance(value, str) and len(value) <= PASSWORD_LIMIT else ''


def make_tokens(user):
    """
    Пара access/refresh токенов. В access вшиты данные самого пользователя — клиент может
    читать их без запроса. Права и пары в токен не кладутся: их сервер каждый раз берёт из базы.
    """
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={
            'user_type': user.user_type,
            'email': user.email,
            'nickname': user.nickname,
            'full_name': user.full_name,
            'avatar_ornament': user.avatar_ornament,
            'ver': user.token_version,
        }
    )
    refresh_token = create_refresh_token(identity=str(user.id),
                                         additional_claims={'ver': user.token_version})
    return access_token, refresh_token


def auth_response(user, status=200):
    access_token, refresh_token = make_tokens(user)
    return jsonify({
        'user': user.to_dict(include_sensitive=True),
        'access_token': access_token,
        'refresh_token': refresh_token,
    }), status


def user_response(user):
    data = user.to_dict(include_sensitive=True)
    return jsonify({'user': data, 'data': {'user': data}})


@auth_bp.route('/register', methods=['POST'])
def register():
    """Регистрация пользователя по email или nickname"""
    data = json_body()

    # Поля (email или nickname - хотя бы одно обязательно)
    email = clean(data.get('email'), 200).lower() or None
    nickname = clean(data.get('nickname'), 50) or None
    password = read_password(data)
    full_name = clean(data.get('full_name'), NAME_LIMIT)

    # Поддержка identifier (определяем email это или nickname)
    identifier = clean(data.get('identifier'), 200)
    if identifier and not email and not nickname:
        if is_email(identifier):
            email = identifier.lower()
        else:
            nickname = identifier

    if not email and not nickname:
        raise invalid('Укажите email или nickname', 'email')
    if not password:
        raise invalid('Пароль обязателен (не длиннее 128 символов)', 'password')
    if email and not validate_email(email):
        raise invalid('Неверный формат email', 'email')
    if nickname and not validate_nickname(nickname):
        raise invalid('Nickname должен содержать 3-20 символов (буквы, цифры, точки, подчёркивания, дефисы)',
                      'nickname')
    if len(password) < 6:
        raise invalid('Пароль должен содержать минимум 6 символов', 'password')
    if email and User.query.filter_by(email=email).first():
        raise invalid('Пользователь с таким email уже существует', 'email')
    if nickname and User.query.filter(db.func.lower(User.nickname) == nickname.lower()).first():
        raise invalid('Пользователь с таким nickname уже существует', 'nickname')

    user = User(
        email=email,
        nickname=nickname,
        full_name=full_name or nickname or email.split('@')[0][:NAME_LIMIT],
        user_type='user',
        is_active=True,
        is_verified=False,
        last_login=utcnow(),
    )
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise invalid('Такой пользователь уже существует', 'email')

    return auth_response(user, 201)


@auth_bp.route('/login', methods=['POST'])
def login():
    """Вход пользователя по email, nickname или identifier"""
    data = json_body()
    password = read_password(data)
    if not password:
        raise invalid('Заполните все поля', 'password')

    identifier = (clean(data.get('identifier'), 200) or clean(data.get('email'), 200)
                  or clean(data.get('nickname'), 50)).lower()
    if not identifier:
        raise invalid('Укажите email, nickname или identifier', 'email')

    column = User.email if is_email(identifier) else db.func.lower(User.nickname)
    user = User.query.filter(column == identifier, User.is_active.is_(True)).first()

    if not user or not user.check_password(password):
        raise ApiError(401, 'Неверные данные для входа')

    user.last_login = utcnow()
    db.session.commit()
    return auth_response(user)


@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    """Обновление токена"""
    access_token, _ = make_tokens(me())
    return jsonify({'access_token': access_token, 'message': 'Токен обновлен'})


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_user():
    """Получить данные текущего пользователя"""
    return jsonify({'data': {'user': me().to_dict(include_sensitive=True)}})


@auth_bp.route('/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    """Обновление профиля пользователя"""
    user = me()
    data = json_body()

    if 'full_name' in data:
        name = clean(data['full_name'], NAME_LIMIT)
        if not name:
            raise invalid('Имя не может быть пустым', 'full_name')
        user.full_name = name

    if 'avatar_ornament' in data:
        ornament = data['avatar_ornament']
        if ornament is not None and (type(ornament) is not int or not 1 <= ornament <= 12):
            raise invalid('Нет такой игрушки', 'avatar_ornament')
        user.avatar_ornament = ornament
        images.drop(user.avatar_media_id)
        user.avatar_media_id = None

    nickname = clean(data.get('nickname'), 50)
    if nickname:
        if not validate_nickname(nickname):
            raise invalid('Nickname должен содержать 3-20 символов (буквы, цифры, точки, подчёркивания, дефисы)',
                          'nickname')
        if User.query.filter(db.func.lower(User.nickname) == nickname.lower(), User.id != user.id).first():
            raise invalid('Этот nickname уже занят', 'nickname')
        user.nickname = nickname

    db.session.commit()
    return user_response(user)


@auth_bp.route('/avatar', methods=['POST'])
@jwt_required()
def upload_avatar():
    user = me()
    file = request.files.get('file')
    if not file:
        raise invalid('Нужна картинка', 'file')
    raw = file.read(AVATAR_MAX_BYTES + 1)
    if len(raw) > AVATAR_MAX_BYTES:
        raise invalid('Фото слишком большое', 'file')
    previous = user.avatar_media_id
    user.avatar_media_id = images.store(raw, user.id, 256, square=True)
    images.drop(previous)
    db.session.commit()
    return user_response(user)


@auth_bp.route('/notifications', methods=['PUT'])
@jwt_required()
def update_notifications():
    user = me()
    channel = json_body().get('notification_channel')
    if channel not in ('email', 'telegram', 'none'):
        raise invalid('Выбери: почта, Telegram или не присылать', 'notification_channel')
    if channel == 'telegram' and not user.telegram_id:
        raise conflict('Сначала подключи Telegram', 'telegram_not_connected')
    if channel == 'email' and not user.email:
        raise invalid('У этого аккаунта нет почты', 'notification_channel')
    user.notification_channel = channel
    db.session.commit()
    return user_response(user)


@auth_bp.route('/telegram/link', methods=['POST'])
@jwt_required()
def create_telegram_link():
    """Одноразовая ссылка на бота: по /start <токен> бот привяжет Telegram к аккаунту."""
    bot = current_app.config.get('TELEGRAM_BOT_USERNAME')
    if not bot or not current_app.config.get('TELEGRAM_BOT_TOKEN'):
        raise ApiError(503, 'Telegram-бот пока не настроен', 'telegram_unavailable')
    token = secrets.token_urlsafe(24)
    expires_at = utcnow() + LINK_TTL
    TelegramLinkToken.query.filter_by(user_id=me().id).delete()
    db.session.add(TelegramLinkToken(token_hash=telegram.token_hash(token), user_id=me().id,
                                     expires_at=expires_at))
    db.session.commit()
    return jsonify({'url': f'https://t.me/{bot}?start={token}', 'expires_at': expires_at.isoformat()})


@auth_bp.route('/telegram/link', methods=['DELETE'])
@jwt_required()
def remove_telegram_link():
    user = me()
    TelegramLinkToken.query.filter_by(user_id=user.id).delete()
    user.telegram_id = None
    if user.notification_channel == 'telegram':
        user.notification_channel = 'email' if user.email else 'none'
    db.session.commit()
    return user_response(user)


@auth_bp.route('/telegram', methods=['POST'])
def sign_in_telegram():
    """Вход из Telegram Mini App по подписанной initData."""
    bot_token = current_app.config.get('TELEGRAM_BOT_TOKEN')
    if not bot_token:
        raise ApiError(503, 'Вход через Telegram пока не настроен', 'telegram_unavailable')
    init_data = json_body().get('init_data')
    tg_user = telegram.verify_init_data(init_data if isinstance(init_data, str) else '', bot_token)
    if not tg_user:
        raise ApiError(401, 'Telegram не подтвердил вход', 'telegram_invalid')

    telegram_id = str(tg_user['id'])
    user = User.query.filter_by(telegram_id=telegram_id).first()
    if user and not user.is_active:
        raise ApiError(403, 'Аккаунт отключён', 'forbidden')
    if not user:
        name = ' '.join(filter(None, [clean(tg_user.get('first_name'), 40),
                                      clean(tg_user.get('last_name'), 40)]))
        user = User(full_name=name[:NAME_LIMIT] or 'Санта', telegram_id=telegram_id,
                    notification_channel='telegram', is_verified=True)
        db.session.add(user)
    user.last_login = utcnow()
    db.session.commit()
    return auth_response(user)


@auth_bp.route('/change-password', methods=['POST'])
@jwt_required()
def change_password():
    """Смена пароля. Старые токены перестают действовать, в ответе — новые."""
    user = me()
    data = json_body()
    current = read_password(data, 'current_password')
    new = read_password(data, 'new_password')
    if not current or not new:
        raise invalid('Необходимы текущий и новый пароль')
    if not user.check_password(current):
        raise invalid('Неверный текущий пароль', 'current_password')
    if len(new) < 6:
        raise invalid('Новый пароль должен содержать минимум 6 символов', 'new_password')

    user.set_password(new)
    user.token_version += 1
    db.session.commit()
    access_token, refresh_token = make_tokens(user)
    return jsonify({'message': 'Пароль успешно изменен', 'access_token': access_token,
                    'refresh_token': refresh_token})


@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    """Восстановление пароля"""
    email = clean(json_body().get('email'), 200).lower()
    if not email:
        raise invalid('Email обязателен', 'email')

    user = User.query.filter_by(email=email, is_active=True).first()
    if user:
        user.reset_token = secrets.token_urlsafe(32)
        user.reset_token_expires = utcnow() + timedelta(hours=1)
        db.session.commit()
        # TODO: Реализовать отправку email с токеном сброса

    # Не сообщаем, есть ли такой пользователь (безопасность)
    return jsonify({'message': 'Если пользователь с таким email существует, инструкции отправлены на почту'})


@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    """Сброс пароля по токену"""
    data = json_body()
    token = clean(data.get('token'), 100)
    password = read_password(data)
    if not token or not password:
        raise invalid('Токен и новый пароль обязательны')

    user = User.query.filter_by(reset_token=token, is_active=True).first()
    if not user or not user.reset_token_expires or user.reset_token_expires < utcnow():
        raise invalid('Недействительный или истекший токен', 'token')
    if len(password) < 6:
        raise invalid('Пароль должен содержать минимум 6 символов', 'password')

    user.set_password(password)
    user.token_version += 1
    user.reset_token = None
    user.reset_token_expires = None
    db.session.commit()
    return jsonify({'message': 'Пароль успешно изменен'})


@auth_bp.route('/verify-email', methods=['POST'])
def verify_email():
    """Верификация email"""
    token = clean(json_body().get('token'), 100)
    user = User.query.filter_by(verification_token=token).first() if token else None
    if not user:
        raise invalid('Недействительный токен верификации', 'token')
    user.is_verified = True
    user.verification_token = None
    db.session.commit()
    return jsonify({'message': 'Email успешно подтвержден'})


@auth_bp.route('/deactivate', methods=['POST'])
@jwt_required()
def deactivate_account():
    """Деактивация аккаунта"""
    user = me()
    password = read_password(json_body())
    if not password:
        raise invalid('Подтверждение паролем обязательно', 'password')
    if not user.check_password(password):
        raise invalid('Неверный пароль', 'password')
    user.is_active = False
    db.session.commit()
    return jsonify({'message': 'Аккаунт деактивирован'})


@auth_bp.route('/deactivate', methods=['DELETE'])
@jwt_required()
def delete_account():
    """Удаление аккаунта и всех личных данных"""
    accounts.delete_account(me())
    db.session.commit()
    return '', 204
