#!/usr/bin/env python3
"""
Демо-аккаунты и группы для показа — через обычное публичное API, доступ к серверу не нужен.

    python3 deploy/seed_demo.py                       # рабочий хост
    python3 deploy/seed_demo.py http://localhost:1337/api

Аккаунты те же, что в блоке «Демо-аккаунты» на входе (сайт, iOS), пароль у всех demo1234.
Запуск повторяемый: аккаунты не пересоздаются, группы появляются, только если их ещё нет.
"""
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

API = (sys.argv[1] if len(sys.argv) > 1 else 'https://foodtrack.beast-inside.kz/api').rstrip('/')
PASSWORD = 'demo1234'
ALMATY = timezone(timedelta(hours=5))

PEOPLE = {
    'aigerim': ('Айгерим', 1),
    'boris': ('Боря', 4),
    'vika': ('Вика', 7),
    'gosha': ('Гоша', None),
}

OFFICE = 'Офис, 3 этаж'
FAMILY = 'Семья'


class ApiError(Exception):
    def __init__(self, status, body):
        super().__init__(f'{status}: {body}')
        self.status = status
        self.body = body


def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    for attempt in range(8):
        request = urllib.request.Request(API + path, data=data, method=method)
        request.add_header('Content-Type', 'application/json')
        request.add_header('User-Agent', 'hohoho-seed')
        if token:
            request.add_header('Authorization', f'Bearer {token}')
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as error:
            text = error.read().decode('utf-8', 'replace')
            # Вход и регистрация ограничены по частоте — ждём и повторяем
            if error.code in (429, 503) and attempt < 7:
                time.sleep(5 + attempt * 5)
                continue
            raise ApiError(error.code, text) from None
    raise RuntimeError('unreachable')


def account(key):
    name, ornament = PEOPLE[key]
    email = f'{key}@demo.kz'
    try:
        auth = call('POST', '/auth/login', {'email': email, 'password': PASSWORD})
        print(f'  {email}: уже есть')
    except ApiError as error:
        if error.status != 401:
            raise
        auth = call('POST', '/auth/register', {'email': email, 'password': PASSWORD, 'full_name': name})
        print(f'  {email}: создан')
    token = auth['access_token']
    call('PUT', '/auth/profile', {'full_name': name, 'avatar_ornament': ornament}, token)
    return {'token': token, 'id': str(auth['user']['id']), 'name': name}


def at(days, hour=12):
    day = datetime.now(ALMATY).replace(hour=hour, minute=0, second=0, microsecond=0) + timedelta(days=days)
    return day.isoformat()


def create_group(owner, name, budget, draw_days, exchange_days, exchange_hour=12):
    return call('POST', '/groups', {
        'name': name, 'budget_minor': budget * 100, 'currency': 'KZT',
        'draw_at': at(draw_days), 'exchange_at': at(exchange_days, exchange_hour),
    }, owner['token'])['group']


def add_items(user, group_id, items, interests='', do_not_gift='', sizes=None):
    for title, comment, price, url in items:
        body = {'title': title, 'comment': comment, 'url': url or ''}
        if price:
            body.update(price_minor=price * 100, currency='KZT')
        call('POST', f'/groups/{group_id}/wishlist/items', body, user['token'])
    call('PUT', f'/groups/{group_id}/wishlist/preferences', {
        'interests': interests, 'do_not_gift': do_not_gift, 'sizes': sizes or {},
    }, user['token'])


def seed_office(u):
    group = create_group(u['aigerim'], OFFICE, 10_000, 3, 9)
    for key in ('boris', 'vika', 'gosha'):
        call('POST', '/groups/join', {'code': group['invite_code']}, u[key]['token'])
    add_items(u['boris'], group['id'], [
        ('Термокружка', 'Чтобы кофе не остывал на планёрке', 6_500, 'https://kaspi.kz/shop/search/?text=термокружка'),
        ('Настолка «Каркассон»', 'Можно базовую версию', 9_900, None),
    ], interests='Настолки, кофе, горы', do_not_gift='сладкое, свечи', sizes={'clothing': 'L', 'shoes': '43'})
    add_items(u['vika'], group['id'], [
        ('Тёплые носки с оленями', 'Размер 37–38', 2_500, None),
        ('Книга про Алматы', 'Любая с фотографиями', 7_000, None),
    ], interests='Фотография, прогулки, чай', do_not_gift='косметика')
    print(f'  «{OFFICE}»: код {group["invite_code"]}')


def seed_family(u):
    # С тремя участниками круг идёт в одну из двух сторон. Для показа нужно, чтобы Боря дарил Вике.
    for _ in range(10):
        group = create_group(u['aigerim'], FAMILY, 20_000, 0, 0, exchange_hour=23)
        for key in ('boris', 'vika'):
            call('POST', '/groups/join', {'code': group['invite_code']}, u[key]['token'])
        add_items(u['vika'], group['id'], [
            ('Шарф крупной вязки', 'Тёплый, не колючий', 12_000, None),
        ], interests='Вязание, сериалы', do_not_gift='статуэтки')
        add_items(u['boris'], group['id'], [
            ('Настолка «Codenames»', '', 8_000, None),
        ], interests='Настолки')
        add_items(u['aigerim'], group['id'], [
            ('Пазл на 1000 деталей', 'С зимним пейзажем', 9_000, None),
        ], interests='Пазлы, выпечка')
        call('POST', f'/groups/{group["id"]}/draw', None, u['aigerim']['token'])
        recipient = call('GET', f'/groups/{group["id"]}/recipient', None, u['boris']['token'])['recipient']
        if recipient['display_name'] == 'Вика':
            break
        call('DELETE', f'/groups/{group["id"]}', None, u['aigerim']['token'])
    gid = group['id']
    # Боря дарит Вике → Вика дарит Айгерим → Айгерим дарит Боре
    call('POST', f'/groups/{gid}/gifts/outgoing/purchased', None, u['boris']['token'])
    call('POST', f'/groups/{gid}/gifts/outgoing/purchased', None, u['vika']['token'])
    call('POST', f'/groups/{gid}/gifts/outgoing/purchased', None, u['aigerim']['token'])
    call('POST', f'/groups/{gid}/gifts/incoming/received', None, u['boris']['token'])
    send_thanks(u['boris'], gid, 'Настолка — огонь, уже сыграли три партии. Спасибо!')
    for conversation in call('GET', f'/groups/{gid}/conversations', None, u['boris']['token'])['conversations']:
        if conversation['my_role'] == 'giver':
            call('POST', f'/conversations/{conversation["id"]}/messages',
                 {'text': 'Привет! Шарф лучше светлый или тёмный?', 'client_id': 'seed-1'}, u['boris']['token'])
    print(f'  «{FAMILY}»: код {group["invite_code"]}, жеребьёвка проведена')


def send_thanks(user, group_id, text):
    boundary = 'hohohoSeedBoundary'
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="text"\r\n\r\n{text}\r\n--{boundary}--\r\n').encode()
    request = urllib.request.Request(API + f'/groups/{group_id}/thanks', data=body, method='POST')
    request.add_header('Content-Type', f'multipart/form-data; boundary={boundary}')
    request.add_header('Authorization', f'Bearer {user["token"]}')
    request.add_header('User-Agent', 'hohoho-seed')
    try:
        urllib.request.urlopen(request, timeout=30).read()
    except urllib.error.HTTPError as error:
        print('  спасибо не отправилось:', error.code, error.read().decode('utf-8', 'replace'))


def main():
    print(f'Сервер: {API}')
    print('Аккаунты:')
    users = {key: account(key) for key in PEOPLE}
    existing = {g['name'] for g in call('GET', '/groups', None, users['aigerim']['token'])['groups']}
    print('Группы:')
    if OFFICE in existing:
        print(f'  «{OFFICE}»: уже есть')
    else:
        seed_office(users)
    if FAMILY in existing:
        print(f'  «{FAMILY}»: уже есть')
    else:
        seed_family(users)
    print(f'Готово. Пароль у всех: {PASSWORD}')


if __name__ == '__main__':
    main()
