import secrets
from datetime import datetime, timezone

from flask import current_app
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.types import DateTime, TypeDecorator
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()

DELETED_NAME = 'Удалённый участник'


def utcnow():
    return datetime.now(timezone.utc)


def new_id():
    """Случайный id: по нему нельзя угадать порядок создания или соседние записи."""
    return secrets.token_hex(8)


def new_secret_id():
    """Непредсказуемый id для переписок и файлов."""
    return secrets.token_urlsafe(24)


def _utc_iso(dt):
    """ISO 8601 со смещением (контракт API)."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


def media_url(media_id):
    if not media_id:
        return None
    base = current_app.config.get('PUBLIC_API_URL') or '/api'
    return f'{base.rstrip("/")}/media/{media_id}'


class UTCDateTime(TypeDecorator):
    """Всегда отдаёт datetime с UTC: SQLite теряет часовой пояс, PostgreSQL — нет."""
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        value = value.astimezone(timezone.utc)
        return value.replace(tzinfo=None) if dialect.name == 'sqlite' else value

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=True, index=True)
    nickname = db.Column(db.String(50), unique=True, nullable=True, index=True)
    password_hash = db.Column(db.String(255), nullable=True)

    full_name = db.Column(db.String(100))
    user_type = db.Column(db.String(20), default='user')  # user, admin
    is_active = db.Column(db.Boolean, default=True)
    is_verified = db.Column(db.Boolean, default=False)

    avatar_ornament = db.Column(db.Integer)  # 1..12
    avatar_media_id = db.Column(db.String(43))
    notification_channel = db.Column(db.String(10), nullable=False, default='email')  # email, telegram, none
    telegram_id = db.Column(db.String(32), unique=True)

    # Растёт при смене пароля и удалении: старые JWT перестают действовать
    token_version = db.Column(db.Integer, nullable=False, default=0)
    deleted_at = db.Column(UTCDateTime)

    created_at = db.Column(UTCDateTime, default=utcnow)
    last_login = db.Column(UTCDateTime)

    # Токены восстановления/верификации
    reset_token = db.Column(db.String(100), unique=True)
    reset_token_expires = db.Column(UTCDateTime)
    verification_token = db.Column(db.String(100), unique=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)

    @property
    def display_name(self):
        if self.deleted_at:
            return DELETED_NAME
        if self.full_name:
            return self.full_name
        if self.nickname:
            return self.nickname
        return self.email.split('@')[0] if self.email else 'Без имени'

    @property
    def avatar_url(self):
        return media_url(self.avatar_media_id)

    def person_dict(self):
        """Всё, что о человеке видят другие участники: ни почты, ни телефона."""
        return {
            'display_name': self.display_name,
            'avatar_ornament': self.avatar_ornament,
            'avatar_url': self.avatar_url,
        }

    def to_dict(self, include_sensitive=False):
        data = {
            'id': str(self.id),
            'email': self.email,
            'nickname': self.nickname,
            'full_name': self.full_name,
            'avatar_ornament': self.avatar_ornament,
            'avatar_url': self.avatar_url,
            'notification_channel': self.notification_channel,
            'telegram_connected': bool(self.telegram_id),
            'user_type': self.user_type,
            'created_at': _utc_iso(self.created_at),
            'last_login': _utc_iso(self.last_login),
        }
        if include_sensitive:
            data['is_active'] = self.is_active
            data['is_verified'] = self.is_verified
        return data


class Media(db.Model):
    """Аватары и фото к «спасибо». Лежат в базе, чтобы деплою не нужен был файловый том."""
    __tablename__ = 'media'
    id = db.Column(db.String(43), primary_key=True, default=new_secret_id)
    owner_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    group_id = db.Column(db.String(16), index=True)
    content_type = db.Column(db.String(40), nullable=False)
    data = db.Column(db.LargeBinary, nullable=False)
    created_at = db.Column(UTCDateTime, default=utcnow)


class Group(db.Model):
    __tablename__ = 'groups'
    id = db.Column(db.String(16), primary_key=True, default=new_id)
    name = db.Column(db.String(60), nullable=False)
    budget_minor = db.Column(db.BigInteger, nullable=False)
    currency = db.Column(db.String(3), nullable=False, default='KZT')
    draw_at = db.Column(UTCDateTime, nullable=False)
    exchange_at = db.Column(UTCDateTime, nullable=False)
    timezone = db.Column(db.String(40), nullable=False, default='Asia/Almaty')
    organizer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    invite_code = db.Column(db.String(6), unique=True, nullable=False, index=True)
    created_at = db.Column(UTCDateTime, default=utcnow)

    drawn_at = db.Column(UTCDateTime)
    revealed_at = db.Column(UTCDateTime)
    draw_failure_notified = db.Column(db.Boolean, nullable=False, default=False)

    # Снимок прогресса: обновляется не чаще раза в PROGRESS_REFRESH_SECONDS
    progress_at = db.Column(UTCDateTime)
    progress_purchased = db.Column(db.Integer, nullable=False, default=0)
    progress_received = db.Column(db.Integer, nullable=False, default=0)

    organizer = db.relationship('User')
    memberships = db.relationship('Membership', back_populates='group', cascade='all, delete-orphan',
                                  order_by='Membership.id')
    exclusions = db.relationship('Exclusion', cascade='all, delete-orphan', order_by='Exclusion.position')
    pairs = db.relationship('Pair', back_populates='group', cascade='all, delete-orphan')


class Membership(db.Model):
    """Участие в группе. Вишлист в каждой группе свой."""
    __tablename__ = 'memberships'
    __table_args__ = (db.UniqueConstraint('group_id', 'user_id'),)
    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.String(16), db.ForeignKey('groups.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    joined_at = db.Column(UTCDateTime, default=utcnow)
    reveal_vote = db.Column(db.Boolean, nullable=False, default=False)

    do_not_gift = db.Column(db.String(500), nullable=False, default='')
    interests = db.Column(db.String(300), nullable=False, default='')
    size_clothing = db.Column(db.String(10))
    size_shoes = db.Column(db.String(10))
    size_ring = db.Column(db.String(10))

    group = db.relationship('Group', back_populates='memberships')
    user = db.relationship('User')
    items = db.relationship('WishlistItem', cascade='all, delete-orphan', order_by='WishlistItem.position')

    @property
    def wishlist_filled(self):
        return bool(self.items or (self.do_not_gift or '').strip() or (self.interests or '').strip())

    def wishlist_dict(self):
        return {
            'items': [item.to_dict() for item in self.items],
            'do_not_gift': self.do_not_gift or '',
            'interests': self.interests or '',
            'sizes': {'clothing': self.size_clothing, 'shoes': self.size_shoes, 'ring': self.size_ring},
        }


class WishlistItem(db.Model):
    __tablename__ = 'wishlist_items'
    id = db.Column(db.String(16), primary_key=True, default=new_id)
    membership_id = db.Column(db.Integer, db.ForeignKey('memberships.id', ondelete='CASCADE'),
                              nullable=False, index=True)
    position = db.Column(db.Integer, nullable=False, default=0)
    title = db.Column(db.String(120), nullable=False)
    comment = db.Column(db.String(500), nullable=False, default='')
    url = db.Column(db.String(500))
    image_url = db.Column(db.String(500))
    price_minor = db.Column(db.BigInteger)
    currency = db.Column(db.String(3))

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'comment': self.comment or '',
            'url': self.url,
            'image_url': self.image_url,
            'price_minor': self.price_minor,
            'currency': self.currency,
        }


class Exclusion(db.Model):
    """Связка людей (пара, семья), которые не дарят друг другу."""
    __tablename__ = 'exclusions'
    id = db.Column(db.String(16), primary_key=True, default=new_id)
    group_id = db.Column(db.String(16), db.ForeignKey('groups.id', ondelete='CASCADE'), nullable=False, index=True)
    position = db.Column(db.Integer, nullable=False, default=0)
    user_ids = db.Column(db.JSON, nullable=False)

    def to_dict(self):
        return {'id': self.id, 'user_ids': [str(user_id) for user_id in self.user_ids]}


class Pair(db.Model):
    """
    Результат жеребьёвки: кто кому дарит. Самая секретная таблица:
    целиком наружу отдаётся только после раскрытия. Внутренний id никуда не уходит.
    """
    __tablename__ = 'pairs'
    __table_args__ = (
        db.UniqueConstraint('group_id', 'giver_id'),
        db.UniqueConstraint('group_id', 'recipient_id'),
        db.CheckConstraint('giver_id <> recipient_id'),
    )
    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.String(16), db.ForeignKey('groups.id', ondelete='CASCADE'), nullable=False, index=True)
    giver_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    recipient_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)

    conversation_id = db.Column(db.String(43), unique=True, nullable=False, default=new_secret_id)
    mitten = db.Column(db.Integer, nullable=False, default=1)
    giver_read_seq = db.Column(db.Integer, nullable=False, default=0)
    recipient_read_seq = db.Column(db.Integer, nullable=False, default=0)

    gift_status = db.Column(db.String(10), nullable=False, default='pending')  # pending, purchased, received

    # Спасибо, которое получатель написал своему Санте
    thanks_text = db.Column(db.String(1000))
    thanks_photo_id = db.Column(db.String(43))
    thanks_sent_at = db.Column(UTCDateTime)

    group = db.relationship('Group', back_populates='pairs')
    giver = db.relationship('User', foreign_keys=[giver_id])
    recipient = db.relationship('User', foreign_keys=[recipient_id])
    messages = db.relationship('Message', cascade='all, delete-orphan', lazy='dynamic')

    def thanks_dict(self):
        if not self.thanks_sent_at:
            return None
        return {
            'text': self.thanks_text,
            'photo_url': media_url(self.thanks_photo_id),
            'sent_at': _utc_iso(self.thanks_sent_at),
        }


class Message(db.Model):
    __tablename__ = 'messages'
    __table_args__ = (db.UniqueConstraint('pair_id', 'sender', 'client_id'),)
    seq = db.Column(db.Integer, primary_key=True)  # порядок внутри базы, наружу не отдаётся
    id = db.Column(db.String(16), unique=True, nullable=False, default=new_id)
    pair_id = db.Column(db.Integer, db.ForeignKey('pairs.id', ondelete='CASCADE'), nullable=False, index=True)
    sender = db.Column(db.String(10), nullable=False)  # giver, recipient
    text = db.Column(db.String(2000), nullable=False)
    client_id = db.Column(db.String(64))
    sent_at = db.Column(UTCDateTime, nullable=False, default=utcnow)


class TelegramLinkToken(db.Model):
    """Одноразовый токен для /start. В базе только хеш."""
    __tablename__ = 'telegram_link_tokens'
    token_hash = db.Column(db.String(64), primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, unique=True)
    expires_at = db.Column(UTCDateTime, nullable=False)


class BotSession(db.Model):
    """На каком шаге диалога человек в боте: что спрошено или какой чат открыт."""
    __tablename__ = 'bot_sessions'
    telegram_id = db.Column(db.String(32), primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    step = db.Column(db.String(30), nullable=False)
    data = db.Column(db.JSON, nullable=False, default=dict)
    updated_at = db.Column(UTCDateTime, nullable=False, default=utcnow)


class Notification(db.Model):
    """Очередь уведомлений. Текст — только факт события, без имён и сообщений."""
    __tablename__ = 'notifications'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    group_id = db.Column(db.String(16), index=True)
    kind = db.Column(db.String(30), nullable=False)
    text = db.Column(db.String(300), nullable=False)
    dedupe_key = db.Column(db.String(120), unique=True)
    send_after = db.Column(UTCDateTime, nullable=False, default=utcnow, index=True)
    claimed_at = db.Column(UTCDateTime)
    sent_at = db.Column(UTCDateTime, index=True)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(UTCDateTime, default=utcnow)


class NotificationRead(db.Model):
    """Докуда человек дочитал центр уведомлений: id последнего увиденного уведомления."""
    __tablename__ = 'notification_reads'
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    last_seen_id = db.Column(db.Integer, nullable=False, default=0)


class PushSubscription(db.Model):
    """
    Устройство, куда слать пуш. Веб — подписка Web Push (endpoint и ключи браузера),
    iOS — токен APNs. Человек сам разрешает уведомления на каждом устройстве.
    """
    __tablename__ = 'push_subscriptions'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    platform = db.Column(db.String(10), nullable=False)
    endpoint = db.Column(db.String(1000), nullable=False, unique=True)
    p256dh = db.Column(db.String(200))
    auth = db.Column(db.String(100))
    created_at = db.Column(UTCDateTime, default=utcnow)


class AppSetting(db.Model):
    """Служебные значения, которые сервер создаёт сам: например, ключи VAPID для веб-пуша."""
    __tablename__ = 'app_settings'
    key = db.Column(db.String(50), primary_key=True)
    value = db.Column(db.Text, nullable=False)
