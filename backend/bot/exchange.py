"""Мой получатель, статусы «куплено» и «получено», спасибо Санте и раскрытие пар."""
import io

from models import db, Media
from services import telegram
from bot import text
from bot.core import button, on_callback, on_step
from bot.groups import back_row, get_group, is_drawn
from bot.wishlist import format_wishlist

STATUS = {'pending': 'ещё не куплен', 'purchased': 'куплен 🛍', 'received': 'получен 📦'}
SKIP = '-'
PHOTO_MAX_BYTES = 5 * 1024 * 1024


@on_callback('rc')
def show_recipient(ctx, group_id):
    group = get_group(ctx, group_id)
    recipient = ctx.api('GET', f'/groups/{group_id}/recipient')['recipient']
    ctx.send(
        f'🎁 В группе «{group["name"]}» ты даришь: {recipient["display_name"]}\n'
        f'Бюджет: до {text.money(group["budget_minor"], group["currency"])}\n'
        f'Вручение: {text.short_date(group["exchange_at"])}\n\n'
        f'{format_wishlist(recipient["wishlist"])}\n\n🤫 Это видишь только ты.',
        [[button('💬 Написать анонимно', f'ch:{group_id}:giver')],
         [button('📦 Статусы', f'st:{group_id}')], back_row(group_id)],
    )


def media_of(photo_url):
    return db.session.get(Media, photo_url.rsplit('/', 1)[-1]) if photo_url else None


def send_photo(ctx, photo_url, caption):
    media = media_of(photo_url)
    if media:
        telegram.send_photo(ctx.chat_id, media.data, caption)


@on_callback('st')
def show_statuses(ctx, group_id, header=None):
    gifts = ctx.api('GET', f'/groups/{group_id}/gifts')['gifts']
    if not is_drawn(group_id):
        ctx.send('Статусы появятся после жеребьёвки.', [back_row(group_id)])
        return
    lines = [header, ''] if header else []
    lines += [f'Подарок, который даришь ты: {STATUS[gifts["outgoing"]]}',
              f'Подарок для тебя: {STATUS[gifts["incoming"]]}']
    keyboard = []
    if gifts['outgoing'] == 'pending':
        keyboard.append([button('🛍 Подарок куплен', f'buy:{group_id}')])
    if gifts['incoming'] != 'received':
        keyboard.append([button('📦 Подарок получен', f'got:{group_id}')])
    else:
        label = '💌 Переписать спасибо' if gifts['thanks_sent'] else '💌 Сказать спасибо Санте'
        keyboard.append([button(label, f'thx:{group_id}')])
    thanks = gifts['thanks_received']
    if thanks:
        lines += ['', f'💌 Тебе сказали спасибо: {thanks["text"]}']
        if thanks['photo_url']:
            keyboard.append([button('📷 Показать фото', f'thp:{group_id}')])
    ctx.send('\n'.join(lines), keyboard + [back_row(group_id)])


@on_callback('thp')
def show_thanks_photo(ctx, group_id):
    thanks = ctx.api('GET', f'/groups/{group_id}/gifts')['gifts']['thanks_received']
    if thanks:
        send_photo(ctx, thanks['photo_url'], thanks['text'])


@on_callback('buy')
def purchased(ctx, group_id):
    ctx.api('POST', f'/groups/{group_id}/gifts/outgoing/purchased')
    show_statuses(ctx, group_id, 'Отметил: подарок куплен.')


@on_callback('got')
def ask_received(ctx, group_id):
    ctx.send('Подарок уже у тебя? Отметку нельзя снять.',
             [[button('Да, он у меня', f'goty:{group_id}')], [button('Пока нет', f'st:{group_id}')]])


@on_callback('goty')
def received(ctx, group_id):
    ctx.api('POST', f'/groups/{group_id}/gifts/incoming/received')
    show_statuses(ctx, group_id, 'С подарком! 🎉')


# ── Спасибо ─────────────────────────────────────────────────────

def cancel_row(group_id):
    return [button('Отмена', f'st:{group_id}')]


@on_callback('thx')
def ask_thanks(ctx, group_id):
    get_group(ctx, group_id)
    ctx.set_state('thanks_text', group_id=group_id)
    ctx.send('Напиши пару слов Санте. Можно сразу фото подарка с подписью.', [cancel_row(group_id)])


@on_step('thanks_text', photo=True)
def thanks_text(ctx, data, value):
    value = value.strip()
    if not value or len(value) > 1000:
        ctx.send('Нужен текст до 1000 символов (для фото — в подписи).', [cancel_row(data['group_id'])])
        return
    if ctx.photo_id:
        send_thanks(ctx, data['group_id'], value, ctx.photo_id)
        return
    ctx.set_state('thanks_photo', group_id=data['group_id'], message=value)
    ctx.send('Добавить фото подарка? Пришли его или отправь без фото.',
             [[button('Отправить без фото', f'in:{SKIP}')], cancel_row(data['group_id'])])


@on_step('thanks_photo', photo=True)
def thanks_photo(ctx, data, value):
    if not ctx.photo_id and value != SKIP:
        ctx.send('Пришли фотографию или нажми кнопку.',
                 [[button('Отправить без фото', f'in:{SKIP}')], cancel_row(data['group_id'])])
        return
    send_thanks(ctx, data['group_id'], data['message'], ctx.photo_id)


def send_thanks(ctx, group_id, message, photo_id):
    form = {'text': message}
    if photo_id:
        form['photo'] = (io.BytesIO(telegram.download_file(photo_id, PHOTO_MAX_BYTES)), 'gift.jpg')
    ctx.api('POST', f'/groups/{group_id}/thanks', form=form)
    ctx.clear_state()
    show_statuses(ctx, group_id, 'Спасибо отправлено Санте 💌')


# ── Раскрытие ───────────────────────────────────────────────────

@on_callback('rv')
def show_reveal(ctx, group_id, header=None):
    group = get_group(ctx, group_id)
    reveal = group['reveal']
    if reveal['revealed']:
        show_pairs(ctx, group)
        return
    if not is_drawn(group_id):
        ctx.send('Раскрывать пока нечего: жеребьёвки не было.', [back_row(group_id)])
        return
    lines = [header, ''] if header else []
    lines += ['🤫 Пары пока секрет.',
              f'Хотят раскрыть: {reveal["votes"]} из {group["member_count"]}.']
    if not reveal['available']:
        lines.append(f'Раскрыть можно в день вручения, {text.short_date(group["exchange_at"])}.')
    keyboard = [[button('Убрать мой голос' if reveal['my_vote'] else '🙋 Я за раскрытие',
                        f'vt:{group_id}:{0 if reveal["my_vote"] else 1}')]]
    if group['my_role'] == 'organizer' and reveal['available']:
        keyboard.append([button('🎉 Раскрыть пары', f'open:{group_id}')])
    ctx.send('\n'.join(lines), keyboard + [back_row(group_id)])


@on_callback('vt')
def vote(ctx, group_id, value):
    ctx.api('PUT', f'/groups/{group_id}/reveal/vote', json={'vote': value == '1'})
    show_reveal(ctx, group_id, 'Голос учтён.')


@on_callback('open')
def ask_reveal(ctx, group_id):
    ctx.send('Раскрыть, кто кому дарил? Это увидит вся группа, и отменить будет нельзя.',
             [[button('🎉 Да, раскрыть', f'openy:{group_id}')], back_row(group_id)])


@on_callback('openy')
def run_reveal(ctx, group_id):
    ctx.api('POST', f'/groups/{group_id}/reveal')
    show_reveal(ctx, group_id)


def show_pairs(ctx, group):
    pairs = ctx.api('GET', f'/groups/{group["id"]}/reveal')['pairs']
    lines = [f'🥁 Кто кому дарил в «{group["name"]}»:', '']
    for pair in pairs:
        lines.append(f'🎅 {pair["giver"]["display_name"]} → 🎁 {pair["recipient"]["display_name"]}')
        if pair['thanks']:
            lines.append(f'   💌 {pair["thanks"]["text"]}')
    keyboard = []
    if any(pair['thanks'] and pair['thanks']['photo_url'] for pair in pairs):
        keyboard.append([button('📷 Фото подарков', f'pics:{group["id"]}')])
    ctx.send('\n'.join(lines), keyboard + [back_row(group['id'])])


@on_callback('pics')
def show_photos(ctx, group_id):
    for pair in ctx.api('GET', f'/groups/{group_id}/reveal')['pairs'][:30]:
        if pair['thanks']:
            send_photo(ctx, pair['thanks']['photo_url'],
                       f'{pair["giver"]["display_name"]} → {pair["recipient"]["display_name"]}')
    ctx.send('Вот и всё 🎄', [back_row(group_id)])
