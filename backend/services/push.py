"""
Пуш-уведомления на устройства: Web Push в браузер и APNs на iPhone.

Веб работает сразу: пара ключей VAPID создаётся при первом обращении и хранится в app_settings
(или задаётся через VAPID_PRIVATE_KEY / VAPID_PUBLIC_KEY). Для iPhone нужен ключ Apple (.p8):
APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY — без них iOS-устройства просто пропускаются.

Ошибки пуша не должны мешать почте и Telegram, поэтому здесь всё перехватывается и логируется.
"""
import base64
import json
import logging
import time

from flask import current_app
from sqlalchemy.exc import IntegrityError

from models import db, AppSetting, PushSubscription

log = logging.getLogger(__name__)

_apns_token = {'value': None, 'issued': 0}


# MARK: Ключи VAPID

def _b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


def vapid_keys():
    """(private_pem, public_key_b64url). Из окружения или из базы; если нигде нет — создаём."""
    config = current_app.config
    if config.get('VAPID_PRIVATE_KEY') and config.get('VAPID_PUBLIC_KEY'):
        return config['VAPID_PRIVATE_KEY'].replace('\\n', '\n'), config['VAPID_PUBLIC_KEY']
    private = db.session.get(AppSetting, 'vapid_private_pem')
    public = db.session.get(AppSetting, 'vapid_public_key')
    if private and public:
        return private.value, public.value

    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    key = ec.generate_private_key(ec.SECP256R1())
    pem = key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption(),
    ).decode()
    point = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    try:
        db.session.add_all([AppSetting(key='vapid_private_pem', value=pem),
                            AppSetting(key='vapid_public_key', value=_b64url(point))])
        db.session.commit()
    except IntegrityError:
        # Другой процесс успел первым — берём его ключи
        db.session.rollback()
        return vapid_keys()
    return pem, _b64url(point)


def apns_configured():
    config = current_app.config
    return bool(config.get('APNS_KEY_ID') and config.get('APNS_TEAM_ID') and config.get('APNS_PRIVATE_KEY'))


# MARK: Отправка

def payload_for(text, events):
    base = (current_app.config.get('PUBLIC_APP_URL') or '').rstrip('/')
    group_id = next((group for _, group in events if group), None)
    kinds = {kind for kind, group in events if group == group_id}
    path = f'/groups/{group_id}' if group_id else '/groups'
    # Сообщение в чате — сразу в нужный диалог: от Санты или от того, кому даришь
    if group_id and kinds == {'message_from_santa'}:
        path += '/chat?with=santa'
    elif group_id and kinds == {'message_from_recipient'}:
        path += '/chat?with=recipient'
    return {
        'title': 'Hohoho',
        'body': text,
        'url': f'{base}{path}' if base else path,
        'tag': f'hohoho-{group_id or "all"}',
    }


def send_to_user(user, text, events=()):
    """Разослать пуш на все устройства человека. Возвращает, сколько ушло."""
    subscriptions = PushSubscription.query.filter_by(user_id=user.id).all()
    if not subscriptions:
        return 0
    payload = payload_for(text, events)
    delivered = 0
    for subscription in subscriptions:
        try:
            ok = _send_web(subscription, payload) if subscription.platform == 'web' else _send_apns(subscription, payload)
        except Exception as error:  # сеть, сервис браузера, Apple — не роняем рассылку
            log.warning('Пуш не ушёл (%s, user=%s): %s', subscription.platform, user.id, error)
            continue
        if ok is None:
            # Подписка больше не действует: браузер отозвал разрешение, приложение удалили
            db.session.delete(subscription)
        elif ok:
            delivered += 1
    db.session.commit()
    return delivered


def _send_web(subscription, payload):
    from pywebpush import WebPushException, webpush
    from py_vapid import Vapid02

    pem, _ = vapid_keys()
    contact = current_app.config.get('VAPID_CONTACT') or 'mailto:santa@hohoho.app'
    try:
        webpush(
            subscription_info={
                'endpoint': subscription.endpoint,
                'keys': {'p256dh': subscription.p256dh, 'auth': subscription.auth},
            },
            data=json.dumps(payload, ensure_ascii=False),
            vapid_private_key=Vapid02.from_pem(pem.encode()),
            vapid_claims={'sub': contact},
            ttl=24 * 3600,
            timeout=10,
        )
        return True
    except WebPushException as error:
        status = getattr(error.response, 'status_code', None)
        if status in (404, 410):
            return None
        raise


def _apns_jwt():
    """Токен провайдера APNs живёт час; обновляем раз в 50 минут."""
    import jwt

    now = int(time.time())
    if _apns_token['value'] and now - _apns_token['issued'] < 50 * 60:
        return _apns_token['value']
    config = current_app.config
    token = jwt.encode(
        {'iss': config['APNS_TEAM_ID'], 'iat': now},
        config['APNS_PRIVATE_KEY'].replace('\\n', '\n'),
        algorithm='ES256',
        headers={'kid': config['APNS_KEY_ID']},
    )
    _apns_token.update(value=token, issued=now)
    return token


def _send_apns(subscription, payload):
    if not apns_configured():
        return False
    import httpx

    config = current_app.config
    host = 'api.sandbox.push.apple.com' if config.get('APNS_USE_SANDBOX') else 'api.push.apple.com'
    body = {
        'aps': {'alert': {'title': payload['title'], 'body': payload['body']}, 'sound': 'default',
                'thread-id': payload['tag']},
        'url': payload['url'],
    }
    with httpx.Client(http2=True, timeout=10) as client:
        response = client.post(
            f'https://{host}/3/device/{subscription.endpoint}',
            json=body,
            headers={
                'authorization': f'bearer {_apns_jwt()}',
                'apns-topic': config.get('APNS_BUNDLE_ID') or 'kz.hohoho.app',
                'apns-push-type': 'alert',
            },
        )
    if response.status_code == 200:
        return True
    reason = response.json().get('reason') if response.content else ''
    if response.status_code == 410 or reason in ('BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic'):
        return None
    raise RuntimeError(f'APNs {response.status_code}: {reason}')
