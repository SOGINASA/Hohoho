"""Уведомления, фоновый воркер и Telegram."""
import hashlib
import hmac
import json
import time
from datetime import datetime, timezone
from urllib.parse import urlencode

import pytest

from models import Notification, User, utcnow
from services import notifications, telegram, worker
from tests.helpers import Person, make_group, shift_dates

BOT_TOKEN = '123456:test-bot-token'


@pytest.fixture
def sent(monkeypatch):
    box = []
    monkeypatch.setattr(notifications, '_send', lambda user, text, events: box.append((user.id, text)))
    return box


@pytest.fixture
def bot(app, monkeypatch):
    calls = []
    app.config.update(TELEGRAM_BOT_TOKEN=BOT_TOKEN, TELEGRAM_BOT_USERNAME='santa_bot')
    monkeypatch.setattr(telegram, 'call', lambda method, payload, timeout=15: calls.append((method, payload)))
    yield calls
    app.config.update(TELEGRAM_BOT_TOKEN='', TELEGRAM_BOT_USERNAME='')


def init_data(user, auth_date=None, token=BOT_TOKEN):
    fields = {'auth_date': str(int(auth_date or time.time())), 'query_id': 'q', 'user': json.dumps(user)}
    check = '\n'.join(f'{k}={fields[k]}' for k in sorted(fields))
    secret = hmac.new(b'WebAppData', token.encode(), hashlib.sha256).digest()
    fields['hash'] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    return urlencode(fields)


def test_draw_reminder_and_message_notifications(client, sent):
    group, people = make_group(client, exchange_in=9)
    gid = group['id']
    people[0].post(f'/groups/{gid}/draw')
    worker.tick()
    assert len(sent) == 4 and all('Жеребьёвка прошла' in text for _, text in sent)

    sent.clear()
    shift_dates(gid, exchange_at=2)
    worker.tick()
    worker.tick()  # напоминание — один раз
    assert len(sent) == 4 and all('Вручение подарков' in text for _, text in sent)

    sent.clear()
    mine = people[0].get(f'/groups/{gid}/conversations').get_json()['conversations']
    to_child, to_santa = mine[0]['id'], mine[1]['id']
    people[0].post(f'/conversations/{to_santa}/messages', json={'text': 'секретный текст'})
    worker.tick()
    assert [text for _, text in sent] == ['Новое сообщение от твоего получателя.']

    sent.clear()
    people[0].post(f'/conversations/{to_child}/messages', json={'text': 'раз'})
    people[0].post(f'/conversations/{to_child}/messages', json={'text': 'два'})
    (pending,) = Notification.query.filter_by(kind='message_from_santa', sent_at=None).all()
    assert pending.send_after.minute % 5 == 0 and pending.send_after > utcnow()
    worker.tick()
    assert sent == []  # ждёт границы 5 минут
    for item in Notification.query.all():
        assert 'Aigerim' not in item.text and 'секретный' not in item.text


def test_channel_none_gets_nothing(client, sent):
    group, people = make_group(client)
    people[1].put('/auth/notifications', json={'notification_channel': 'none'})
    people[0].post(f'/groups/{group["id"]}/draw')
    worker.tick()
    assert len(sent) == 3


def test_failed_delivery_is_retried(client, monkeypatch):
    group, people = make_group(client)
    people[0].post(f'/groups/{group["id"]}/draw')

    def broken(user, text, events):
        raise OSError('smtp down')

    monkeypatch.setattr(notifications, '_send', broken)
    worker.tick()
    waiting = Notification.query.all()
    assert waiting and all(n.sent_at is None and n.attempts == 1 and n.send_after > utcnow() for n in waiting)


def test_quiet_hours(app):
    app.config['NOTIFY_QUIET_HOURS'] = (23, 9)
    try:
        night = datetime(2026, 12, 10, 19, 30, tzinfo=timezone.utc)  # 00:30 в Алматы
        morning = notifications.after_quiet_hours(night, 'Asia/Almaty')
        assert morning == datetime(2026, 12, 11, 4, 0, tzinfo=timezone.utc)
        late = datetime(2026, 12, 10, 18, 5, tzinfo=timezone.utc)  # 23:05
        assert notifications.after_quiet_hours(late, 'Asia/Almaty') == morning
        day = datetime(2026, 12, 10, 8, 0, tzinfo=timezone.utc)
        assert notifications.after_quiet_hours(day, 'Asia/Almaty') == day
    finally:
        app.config['NOTIFY_QUIET_HOURS'] = None


def test_auto_draw_failure_is_reported_once(client, sent):
    group, people = make_group(client, names=('A1', 'B1', 'C1'))
    gid = group['id']
    people[0].put(f'/groups/{gid}/exclusions',
                  json={'exclusions': [{'user_ids': [people[0].id, people[1].id]}]})
    shift_dates(gid, draw_at=-0.01)
    worker.tick()
    worker.tick()
    assert [text for _, text in sent] == [notifications.TEXTS['draw_failed']]


def test_telegram_unconfigured(client):
    person = Person(client, 'Aigerim')
    assert person.post('/auth/telegram/link').status_code == 503
    assert client.post('/api/auth/telegram', json={'init_data': 'x'}).status_code == 503
    refused = person.put('/auth/notifications', json={'notification_channel': 'telegram'})
    assert refused.status_code == 409 and refused.get_json()['code'] == 'telegram_not_connected'


def test_telegram_linking(client, bot):
    person = Person(client, 'Aigerim')
    link = person.post('/auth/telegram/link').get_json()
    assert link['url'].startswith('https://t.me/santa_bot?start=')
    token = link['url'].split('start=')[1]
    update = {'message': {'chat': {'id': 42, 'type': 'private'}, 'from': {'id': 42}, 'text': f'/start {token}'}}
    telegram.handle_update(update)
    assert person.get('/auth/me').get_json()['data']['user']['telegram_connected'] is True
    telegram.handle_update(update)  # токен одноразовый
    assert 'устарела' in bot[-1][1]['text']
    chosen = person.put('/auth/notifications', json={'notification_channel': 'telegram'})
    assert chosen.status_code == 200
    removed = person.delete('/auth/telegram/link').get_json()['user']
    assert removed['telegram_connected'] is False and removed['notification_channel'] == 'email'


def test_telegram_mini_app_sign_in(client, bot):
    data = init_data({'id': 777, 'first_name': 'Дана'})
    first = client.post('/api/auth/telegram', json={'init_data': data})
    assert first.status_code == 200, first.get_json()
    user = first.get_json()['user']
    assert user['full_name'] == 'Дана' and user['email'] is None and user['telegram_connected']
    second = client.post('/api/auth/telegram', json={'init_data': data})
    assert second.get_json()['user']['id'] == user['id']
    assert User.query.count() == 1

    forged = init_data({'id': 1}, token='999:other')
    stale = init_data({'id': 1}, auth_date=time.time() - 2 * 86400)
    tampered = data.replace('777', '778')
    for bad in (forged, stale, tampered, '', 'user=%7B%22id%22%3A1%7D'):
        assert client.post('/api/auth/telegram', json={'init_data': bad}).status_code == 401, bad
