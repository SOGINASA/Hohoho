"""Центр уведомлений в приложении и подписки на пуш."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy import or_

from models import db, Group, Notification, NotificationRead, PushSubscription, utcnow, _utc_iso as iso
from services import push
from utils.access import me
from utils.errors import invalid
from utils.validation import json_body

notifications_bp = Blueprint('notifications', __name__)

PAGE = 50


def _visible(user_id):
    """
    Что уже можно показать в центре. Сообщение от Санты — только после его отложенной отправки:
    точное время выдало бы Санту. Остальное — сразу, даже если рассылка ждёт конца тихих часов.
    """
    return Notification.query.filter(
        Notification.user_id == user_id,
        or_(Notification.kind != 'message_from_santa', Notification.send_after <= utcnow()),
    )


@notifications_bp.route('/notifications', methods=['GET'])
@jwt_required()
def list_notifications():
    user = me()
    items = _visible(user.id).order_by(Notification.id.desc()).limit(PAGE).all()
    read = db.session.get(NotificationRead, user.id)
    seen = read.last_seen_id if read else 0
    names = {g.id: g.name for g in Group.query.filter(Group.id.in_({i.group_id for i in items if i.group_id})).all()}
    unread = _visible(user.id).filter(Notification.id > seen).count()
    return jsonify({
        'notifications': [{
            'id': item.id,
            'kind': item.kind,
            'text': item.text,
            'group_id': item.group_id if item.group_id in names else None,
            'group_name': names.get(item.group_id),
            'created_at': iso(item.created_at),
            'unread': item.id > seen,
        } for item in items],
        'unread_count': unread,
    })


@notifications_bp.route('/notifications/read', methods=['POST'])
@jwt_required()
def mark_read():
    user = me()
    latest = _visible(user.id).order_by(Notification.id.desc()).first()
    read = db.session.get(NotificationRead, user.id)
    if read is None:
        read = NotificationRead(user_id=user.id, last_seen_id=0)
        db.session.add(read)
    if latest and latest.id > read.last_seen_id:
        read.last_seen_id = latest.id
    db.session.commit()
    return '', 204


@notifications_bp.route('/push/config', methods=['GET'])
@jwt_required()
def push_config():
    _, public_key = push.vapid_keys()
    return jsonify({'web_public_key': public_key, 'apns': push.apns_configured()})


@notifications_bp.route('/push/subscriptions', methods=['POST'])
@jwt_required()
def subscribe():
    user = me()
    data = json_body()
    platform = data.get('platform')
    if platform == 'web':
        endpoint = data.get('endpoint')
        keys = data.get('keys') if isinstance(data.get('keys'), dict) else {}
        if not isinstance(endpoint, str) or not endpoint.startswith('https://') or len(endpoint) > 1000:
            raise invalid('Нужна подписка браузера', 'endpoint')
        if not isinstance(keys.get('p256dh'), str) or not isinstance(keys.get('auth'), str):
            raise invalid('Нужны ключи подписки', 'keys')
        p256dh, auth = keys['p256dh'][:200], keys['auth'][:100]
    elif platform == 'ios':
        endpoint = data.get('token')
        if not isinstance(endpoint, str) or not endpoint.isalnum() or len(endpoint) > 200:
            raise invalid('Нужен токен устройства', 'token')
        p256dh = auth = None
    else:
        raise invalid('Платформа: web или ios', 'platform')

    # Устройство одно, а аккаунт мог смениться — подписка переходит к тому, кто вошёл сейчас
    subscription = PushSubscription.query.filter_by(endpoint=endpoint).first()
    if subscription is None:
        subscription = PushSubscription(endpoint=endpoint)
        db.session.add(subscription)
    subscription.user_id = user.id
    subscription.platform = platform
    subscription.p256dh = p256dh
    subscription.auth = auth
    db.session.commit()
    return jsonify({'subscribed': True}), 201


@notifications_bp.route('/push/subscriptions', methods=['DELETE'])
@jwt_required()
def unsubscribe():
    user = me()
    data = request.get_json(silent=True) or {}
    endpoint = data.get('endpoint') or data.get('token')
    if isinstance(endpoint, str):
        PushSubscription.query.filter_by(user_id=user.id, endpoint=endpoint).delete()
        db.session.commit()
    return '', 204


@notifications_bp.route('/push/test', methods=['POST'])
@jwt_required()
def test_push():
    """Проверочный пуш на все устройства человека — чтобы убедиться, что всё доходит."""
    user = me()
    delivered = push.send_to_user(user, 'Уведомления работают. Ho-ho-ho!')
    return jsonify({'delivered': delivered})
