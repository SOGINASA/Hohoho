"""Центр уведомлений и пуш на устройства."""
import base64
import json

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

from models import db, Notification, PushSubscription
from services import push, worker
from tests.helpers import make_group


def browser_keys():
    """Ключи, как их выдаёт браузер при подписке."""
    key = ec.generate_private_key(ec.SECP256R1())
    point = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    encode = lambda raw: base64.urlsafe_b64encode(raw).rstrip(b'=').decode()
    return {'p256dh': encode(point), 'auth': encode(b'0123456789abcdef')}


def subscribe(person, endpoint='https://push.example.com/send/abc'):
    return person.post('/push/subscriptions', json={'platform': 'web', 'endpoint': endpoint, 'keys': browser_keys()})


@pytest.fixture
def pushed(monkeypatch):
    box = []

    def fake(subscription, payload):
        box.append((subscription.user_id, payload))
        return True

    monkeypatch.setattr(push, '_send_web', fake)
    return box


def test_center_lists_events_and_counts_unread(client):
    group, people = make_group(client)
    people[0].post(f'/groups/{group["id"]}/draw')

    body = people[1].get('/notifications').get_json()
    assert body['unread_count'] == 1
    first = body['notifications'][0]
    assert first['kind'] == 'draw' and first['unread'] is True
    assert first['group_id'] == group['id'] and first['group_name'] == 'Офис'

    assert people[1].post('/notifications/read').status_code == 204
    body = people[1].get('/notifications').get_json()
    assert body['unread_count'] == 0 and body['notifications'][0]['unread'] is False
    # Прочитанное у одного не трогает других
    assert people[2].get('/notifications').get_json()['unread_count'] == 1


def test_santa_message_waits_in_center_too(client):
    group, people = make_group(client)
    gid = group['id']
    people[0].post(f'/groups/{gid}/draw')
    for person in people:
        person.post('/notifications/read')
    to_recipient = next(c for c in people[0].get(f'/groups/{gid}/conversations').get_json()['conversations']
                        if c['my_role'] == 'giver')
    people[0].post(f'/conversations/{to_recipient["id"]}/messages', json={'text': 'привет'})

    # Время сообщения Санты выдало бы его, поэтому до отложенной отправки в центре пусто
    recipient = next(p for p in people if any(
        n.kind == 'message_from_santa' for n in Notification.query.filter_by(user_id=p.id).all()))
    assert recipient.get('/notifications').get_json()['unread_count'] == 0
    Notification.query.filter_by(kind='message_from_santa').update({'send_after': Notification.created_at})
    db.session.commit()
    kinds = [n['kind'] for n in recipient.get('/notifications').get_json()['notifications']]
    assert 'message_from_santa' in kinds


def test_silent_user_sees_center_but_gets_nothing(client, pushed):
    group, people = make_group(client)
    people[1].put('/auth/notifications', json={'notification_channel': 'none'})
    subscribe(people[1])
    people[0].post(f'/groups/{group["id"]}/draw')
    worker.tick()
    assert people[1].get('/notifications').get_json()['unread_count'] == 1
    assert all(user_id != people[1].id for user_id, _ in pushed)


def test_push_goes_to_subscribed_devices_with_link(client, pushed):
    group, people = make_group(client)
    assert subscribe(people[1]).status_code == 201
    people[0].post(f'/groups/{group["id"]}/draw')
    worker.tick()
    assert len(pushed) == 1
    user_id, payload = pushed[0]
    assert str(user_id) == str(people[1].id)
    assert payload['title'] == 'Hohoho' and 'Жеребьёвка прошла' in payload['body']
    assert payload['url'].endswith(f'/groups/{group["id"]}')


def test_subscription_validation_and_device_handover(client):
    _, people = make_group(client, names=('Aigerim', 'Boris', 'Vika'))
    bad = people[0].post('/push/subscriptions', json={'platform': 'web', 'endpoint': 'http://x', 'keys': {}})
    assert bad.status_code == 400
    assert people[0].post('/push/subscriptions', json={'platform': 'fax'}).status_code == 400

    subscribe(people[0], 'https://push.example.com/one')
    subscribe(people[1], 'https://push.example.com/one')  # тот же браузер, вошёл другой человек
    rows = PushSubscription.query.all()
    assert len(rows) == 1 and str(rows[0].user_id) == str(people[1].id)

    assert people[1].call('DELETE', '/push/subscriptions', json={'endpoint': 'https://push.example.com/one'}).status_code == 204
    assert PushSubscription.query.count() == 0


def test_vapid_key_is_created_once(client):
    _, people = make_group(client, names=('Aigerim', 'Boris', 'Vika'))
    first = people[0].get('/push/config').get_json()['web_public_key']
    second = people[1].get('/push/config').get_json()['web_public_key']
    assert first == second and len(base64.urlsafe_b64decode(first + '==')) == 65


def test_real_web_push_is_encrypted_and_dead_subscriptions_removed(client, monkeypatch):
    """Настоящий pywebpush: шифрование aes128gcm и подпись VAPID. Сеть подменяем."""
    import requests

    sent = []

    class Response:
        def __init__(self, status):
            self.status_code = status
            self.text = ''
            self.reason = 'Gone'
            self.headers = {}

    status = {'code': 201}

    def fake_post(url, data=None, headers=None, timeout=None, **kwargs):
        sent.append((url, headers, data))
        return Response(status['code'])

    monkeypatch.setattr(requests, 'post', fake_post)
    _, people = make_group(client, names=('Aigerim', 'Boris', 'Vika'))
    subscribe(people[0])

    assert people[0].post('/push/test').get_json()['delivered'] == 1
    url, headers, data = sent[0]
    assert url == 'https://push.example.com/send/abc'
    assert headers['content-encoding'] == 'aes128gcm'
    assert headers['authorization'].startswith('vapid t=')
    assert 'Уведомления работают'.encode() not in data  # тело зашифровано

    # Браузер отозвал подписку — сервис отвечает 410, подписка удаляется
    status['code'] = 410
    assert people[0].post('/push/test').get_json()['delivered'] == 0
    assert PushSubscription.query.count() == 0


def test_chat_push_opens_the_right_dialog(client):
    from services.push import payload_for
    with client.application.app_context():
        assert payload_for('x', [('message_from_santa', 'g1')])['url'].endswith('/groups/g1/chat?with=santa')
        assert payload_for('x', [('message_from_recipient', 'g1')])['url'].endswith('/groups/g1/chat?with=recipient')
        assert payload_for('x', [('draw', 'g1')])['url'].endswith('/groups/g1')
