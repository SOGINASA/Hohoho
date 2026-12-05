"""Телеграм-бот: весь сценарий нажатиями и сообщениями, как это делает человек."""
import io

import pytest
from PIL import Image

import bot
from models import db, BotSession, Group, Media, Membership, Notification, Pair, User
from services import ml_bridge, telegram, worker
from tests.helpers import Person, make_group, shift_dates
from utils.errors import ApiError


def jpeg():
    out = io.BytesIO()
    Image.new('RGB', (40, 40), 'red').save(out, 'JPEG')
    return out.getvalue()


@pytest.fixture
def tg(app, monkeypatch):
    """Поддельный Telegram: всё отправленное складывается в список."""
    box = []

    def call(method, payload, timeout=15):
        box.append((method, payload))

    app.config.update(TELEGRAM_BOT_TOKEN='123456:test', TELEGRAM_BOT_USERNAME='santa_bot')
    monkeypatch.setattr(telegram, 'call', call)
    monkeypatch.setattr(telegram, 'download_file', lambda file_id, limit: jpeg())
    monkeypatch.setattr(telegram, 'send_photo',
                        lambda chat_id, image, caption='': box.append(('sendPhoto', {'chat_id': chat_id,
                                                                                     'text': caption})))
    yield box
    app.config.update(TELEGRAM_BOT_TOKEN='', TELEGRAM_BOT_USERNAME='')


class Chat:
    counter = 0

    def __init__(self, box, telegram_id, name):
        self.box = box
        self.id = telegram_id
        self.name = name

    def _run(self, update):
        start = len(self.box)
        bot.handle_update(update)
        replies = [p for m, p in self.box[start:] if m in ('sendMessage', 'sendPhoto')]
        self.last = replies
        return '\n'.join(p.get('text', '') for p in replies)

    def _message(self, **extra):
        Chat.counter += 1
        return {'message_id': Chat.counter, 'chat': {'id': self.id, 'type': 'private'},
                'from': {'id': self.id, 'first_name': self.name}, **extra}

    def say(self, text):
        return self._run({'message': self._message(text=text)})

    def photo(self, caption=None):
        extra = {'photo': [{'file_id': 'small'}, {'file_id': 'big'}]}
        if caption:
            extra['caption'] = caption
        return self._run({'message': self._message(**extra)})

    def press(self, data):
        assert len(data.encode()) <= 64
        message = self._message()
        return self._run({'callback_query': {'id': 'q', 'data': data, 'message': message,
                                             'from': message['from']}})

    def buttons(self):
        rows = [row for p in self.last for row in p.get('reply_markup', {}).get('inline_keyboard', [])]
        return {b['text']: b.get('callback_data') or b.get('url') for row in rows for b in row}

    def user(self):
        return User.query.filter_by(telegram_id=str(self.id)).one()


def create_group(chat):
    chat.say('/new')
    chat.say('Офис')
    chat.say('10 000')
    chat.say('через пень колоду')
    chat.say('завтра')
    day = [data for label, data in chat.buttons().items() if label == 'Через 2 недели'][0]
    reply = chat.press(day)
    assert 'Группа создана' in reply and 'https://t.me/santa_bot?start=join_' in reply
    db.session.expire_all()
    return Group.query.one()


def party(tg, names=('Aigerim', 'Boris', 'Vika')):
    chats = [Chat(tg, 100 + i, name) for i, name in enumerate(names)]
    chats[0].say('/start')
    group = create_group(chats[0])
    gid, code = group.id, group.invite_code
    for chat in chats[1:]:
        assert 'Тебя зовут' in chat.say(f'/start join_{code}')
        assert 'Добро пожаловать' in chat.press(f'join:{code}')
    return gid, chats


def chats_by_user(chats):
    return {chat.user().id: chat for chat in chats}


def test_whole_exchange_in_bot(client, tg):
    gid, chats = party(tg)
    organizer = chats[0]
    group = db.session.get(Group, gid)
    assert group.budget_minor == 1_000_000 and group.currency == 'KZT'

    # Вишлист: желание, «не дарить», размеры
    for chat in chats:
        chat.press(f'wa:{gid}')
        chat.say(f'Книга для {chat.name}')
        chat.press('in:-')
        reply = chat.press('in:-')
        assert 'Добавил в вишлист' in reply
        chat.press(f'wf:{gid}:dng')
        assert 'носки' in chat.say('носки')
    organizer.press(f'ws:{gid}')
    assert 'одежда M, обувь 42' in organizer.say('M, 42, -')

    assert 'Участников: 3' in organizer.press(f'dr:{gid}')
    assert 'Жеребьёвка прошла' in organizer.press(f'dry:{gid}')

    db.session.expire_all()
    pairs = {p.giver_id: p.recipient_id for p in Pair.query.all()}
    by_user = chats_by_user(chats)
    giver = organizer
    receiver = by_user[pairs[giver.user().id]]
    third = next(c for c in chats if c not in (giver, receiver))
    reply = giver.press(f'rc:{gid}')
    assert f'ты даришь: {receiver.name}' in reply and f'Книга для {receiver.name}' in reply
    assert f'Книга для {third.name}' not in reply

    # Уведомления о жеребьёвке — с кнопкой
    start = len(tg)
    worker.tick()
    pushes = [p for m, p in tg[start:] if m == 'sendMessage']
    assert len(pushes) == 3 and all(f'rc:{gid}' in str(p['reply_markup']) for p in pushes)

    # Анонимный чат в обе стороны
    giver.press(f'ch:{gid}:giver')
    assert 'Отправлено получателю' in giver.say('Какой цвет любишь?')
    reply = receiver.press(f'ch:{gid}:recipient')
    assert 'Санта: Какой цвет любишь?' in reply and giver.name not in reply
    assert 'Отправлено Санте' in receiver.say('Зелёный')
    assert f'{receiver.name}: Зелёный' in giver.press(f'ch:{gid}:giver')

    # Статусы и прогресс без имён
    assert 'куплен' in giver.press(f'buy:{gid}')
    assert 'С подарком' in receiver.press(f'goty:{gid}')
    progress = organizer.press(f'pg:{gid}')
    assert 'Получено: 1 из 3' in progress
    assert not any(chat.name in progress for chat in chats)

    # Спасибо с фото
    receiver.press(f'thx:{gid}')
    assert 'Спасибо отправлено' in receiver.photo(caption='Лучший подарок!')
    assert 'Лучший подарок!' in giver.press(f'st:{gid}')
    giver.press(f'thp:{gid}')
    assert tg[-1][0] == 'sendPhoto' and Media.query.count() == 1

    # Раскрытие — только в день вручения и только организатором
    assert 'секрет' in organizer.press(f'rv:{gid}')
    assert 'не раньше' in organizer.press(f'openy:{gid}')
    shift_dates(gid, exchange_at=-0.01)
    assert 'Хотят раскрыть: 1 из 3' in third.press(f'vt:{gid}:1')
    assert '⚠️' in third.press(f'openy:{gid}')
    reply = organizer.press(f'openy:{gid}')
    assert f'{giver.name} → 🎁 {receiver.name}' in reply
    third.press(f'pics:{gid}')
    assert any(m == 'sendPhoto' for m, _ in tg[-3:])


def test_strangers_and_members_cannot_peek(client, tg):
    gid, chats = party(tg)
    chats[0].press(f'dry:{gid}')
    stranger = Chat(tg, 999, 'Spy')
    assert 'Напиши /start' in stranger.press(f'rc:{gid}')
    stranger.say('/start')
    for data in (f'rc:{gid}', f'mb:{gid}', f'ch:{gid}:giver', f'wl:{gid}'):
        assert 'не твоя группа' in stranger.press(data), data
    for data in (f'pg:{gid}', f'ex:{gid}', f'xn:{gid}', f'dely:{gid}'):
        assert '⚠️' in chats[1].press(data), data
    # В групповом чате Telegram бот молчит
    start = len(tg)
    bot.handle_update({'message': {'chat': {'id': -5, 'type': 'group'}, 'from': {'id': 100}, 'text': '/groups'}})
    assert len(tg) == start


def test_exclusions_and_impossible_draw(client, tg):
    gid, chats = party(tg)
    organizer = chats[0]
    organizer.press(f'xn:{gid}')
    ids = [str(c.user().id) for c in chats]
    organizer.press(f'xt:{gid}:{ids[0]}')
    assert 'хотя бы двоих' in organizer.press(f'xs:{gid}')
    organizer.press(f'xt:{gid}:{ids[1]}')
    assert 'Связка сохранена' in organizer.press(f'xs:{gid}')
    assert 'Не получается' in organizer.press(f'dry:{gid}')
    remove = organizer.press(f'ex:{gid}') and organizer.buttons()['❌ Убрать связку 1']
    reply = organizer.press(remove)
    assert 'Связка убрана' in reply and 'исключений нет' in reply
    assert 'Жеребьёвка прошла' in organizer.press(f'dry:{gid}')


def test_link_preview_fills_wish(client, tg, monkeypatch):
    gid, chats = party(tg)
    chat = chats[0]
    monkeypatch.setattr(ml_bridge, 'link_preview', lambda url: {
        'title': 'Лего', 'price_minor': 500_000, 'currency': 'KZT', 'image_url': None, 'site': 'shop.kz'})
    chat.press(f'wa:{gid}')
    assert 'Нашёл: Лего — 5 000 ₸' in chat.say('https://shop.kz/lego')
    assert 'Лего — 5 000 ₸' in chat.say('большое')

    def broken(url):
        raise ApiError(422, 'Впиши название вручную.', 'preview_unavailable')

    monkeypatch.setattr(ml_bridge, 'link_preview', broken)
    chat.press(f'wa:{gid}')
    assert 'вручную' in chat.say('https://shop.kz/x')
    chat.say('Чайник')
    assert 'https://shop.kz/x' in chat.press('in:-')


def test_notification_closes_other_chat(client, tg):
    gid, chats = party(tg)
    chats[0].press(f'dry:{gid}')
    worker.tick()
    db.session.expire_all()
    by_user = chats_by_user(chats)
    pairs = {p.giver_id: p.recipient_id for p in Pair.query.all()}
    middle = chats[0]
    child = by_user[pairs[middle.user().id]]
    middle.press(f'ch:{gid}:recipient')  # открыт чат с Сантой
    child.press(f'ch:{gid}:recipient')
    santa_of_middle = by_user[next(g for g, r in pairs.items() if r == middle.user().id)]
    # получатель пишет «мне», пока открыт чат с Сантой
    child.say('Привет, Санта')
    start = len(tg)
    worker.tick()
    push = next(p for m, p in tg[start:] if m == 'sendMessage' and p['chat_id'] == str(middle.id))
    assert 'Открытый чат закрыт' in push['text'] and f'ch:{gid}:giver' in str(push['reply_markup'])
    assert 'Не понял' in middle.say('это не должно никуда уйти')
    assert 'это не должно' not in santa_of_middle.press(f'ch:{gid}:giver')


def test_linking_replaces_bot_account_only_after_confirmation(client, tg):
    gid, chats = party(tg)
    chat = chats[1]
    old_id = chat.user().id
    person = Person(client, 'Webber')
    token = person.post('/auth/telegram/link').get_json()['url'].split('start=')[1]
    assert 'аккаунт бота удалится' in chat.say(f'/start {token}')
    assert chat.user().id == old_id
    assert 'подключён к аккаунту «Webber»' in chat.press('relink')
    db.session.expire_all()
    assert str(chat.user().id) == person.id
    assert db.session.get(User, old_id).deleted_at
    assert not Membership.query.filter_by(user_id=old_id).count()


def test_profile_and_account_deletion(client, tg):
    chat = Chat(tg, 5, 'Dana')
    chat.say('/start')
    chat.press('name')
    assert 'Дана' in chat.say('Дана')
    chat.press('avatar')
    assert 'Здесь нужен' not in chat.photo()
    assert chat.user().avatar_media_id
    assert 'выключены' in chat.press('notify:none')
    chat.press('name')
    assert 'удалён' in chat.press('wipeyes')
    assert not User.query.filter_by(telegram_id='5').first() and not BotSession.query.count()
    assert 'Напиши /start' in chat.press('groups')
    assert User.query.count() == 1


def test_polling_and_photo_upload(app, monkeypatch):
    """Настоящие call/poll/send_photo/download_file, подменена только сеть."""
    import json
    import threading
    import urllib.request

    stop, requests = threading.Event(), []
    updates = [{'update_id': 7, 'message': {'message_id': 1, 'chat': {'id': 8, 'type': 'private'},
                                            'from': {'id': 8, 'first_name': 'Dana'}, 'text': '/start'}}]

    def urlopen(request, timeout=None):
        url = request if isinstance(request, str) else request.full_url
        requests.append(request)
        method = url.rsplit('/', 1)[1]
        if '/file/bot' in url:
            return io.BytesIO(b'12345')
        result = {'getFile': {'file_path': 'photos/a.jpg'}}.get(method, True)
        if method == 'getUpdates':
            result = [updates.pop()] if updates else []
            if json.loads(request.data)['offset'] == 8:
                stop.set()
        return io.BytesIO(json.dumps({'ok': True, 'result': result}).encode())

    monkeypatch.setattr(urllib.request, 'urlopen', urlopen)
    app.config.update(TELEGRAM_BOT_TOKEN='123456:test')
    try:
        telegram.poll(app, stop)
        methods = [r.full_url.rsplit('/', 1)[1] for r in requests]
        assert methods == ['setMyCommands', 'getUpdates', 'sendMessage', 'getUpdates']
        assert User.query.filter_by(telegram_id='8').one().full_name == 'Dana'

        assert telegram.download_file('x', 5) == b'12345'
        with pytest.raises(telegram.FileTooBig):
            telegram.download_file('x', 4)

        telegram.send_photo(8, jpeg(), 'подпись')
        sent = requests[-1]
        with app.test_request_context(method='POST', data=sent.data,
                                      content_type=sent.get_header('Content-type')):
            from flask import request as parsed
            assert parsed.form['chat_id'] == '8' and parsed.form['caption'] == 'подпись'
            assert parsed.files['photo'].read() == jpeg()
    finally:
        app.config.update(TELEGRAM_BOT_TOKEN='')


def test_stale_dialog_is_forgotten(client, tg):
    chat = Chat(tg, 6, 'Dana')
    chat.say('/start')
    chat.say('/new')
    row = db.session.get(BotSession, '6')
    row.updated_at = row.updated_at.replace(year=row.updated_at.year - 1)
    db.session.commit()
    assert 'Не понял' in chat.say('Офис')
