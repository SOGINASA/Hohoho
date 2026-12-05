"""Группы: создание, приглашения, участники, исключения, жеребьёвка и прогресс."""
from datetime import date, timedelta
from urllib.parse import urlencode

from models import db, Group
from bot import text
from bot.core import ApiFailed, button, link_button, on_callback, on_step
from bot.menu import MENU_ROW

PHASES = {'gathering': '⏳ сбор участников', 'drawn': '🎁 готовим подарки',
          'exchanged': '🎉 подарки вручены', 'archived': '📦 в архиве'}
CANCEL_ROW = [button('Отмена', 'menu')]


def back_row(group_id):
    return [button('⬅️ К группе', f'g:{group_id}')]


def get_group(ctx, group_id):
    return ctx.api('GET', f'/groups/{group_id}')['group']


def is_drawn(group_id):
    """Вызывать после get_group: тот уже проверил участие и провёл авто-жеребьёвку."""
    return bool(db.session.get(Group, group_id).drawn_at)


@on_callback('groups')
def list_groups(ctx):
    groups = ctx.api('GET', '/groups')['groups']
    keyboard = [[button(f'{PHASES[g["phase"]].split()[0]} {g["name"]}', f'g:{g["id"]}')] for g in groups]
    keyboard += [[button('➕ Создать', 'new'), button('🔑 По коду', 'code')], MENU_ROW]
    ctx.send('Твои группы:' if groups else 'Пока нет ни одной группы. Создай свою или вступи по коду.', keyboard)


@on_callback('g')
def show_group(ctx, group_id, header=None):
    group = get_group(ctx, group_id)
    drawn = is_drawn(group_id)
    organizer = group['my_role'] == 'organizer'
    lines = [header, ''] if header else []
    lines += [
        f'🎄 {group["name"]}',
        PHASES[group['phase']],
        f'Бюджет: до {text.money(group["budget_minor"], group["currency"])}',
        f'Жеребьёвка: {text.short_date(group["draw_at"])}' + (' ✅' if drawn else ''),
        f'Вручение: {text.short_date(group["exchange_at"])}',
        f'Участников: {group["member_count"]}',
        f'Организатор: {group["organizer_name"]}' + (' (это ты)' if organizer else ''),
    ]
    if not group['my_wishlist_filled'] and not drawn:
        lines += ['', '📝 Заполни вишлист, чтобы Санте было проще.']

    keyboard = []
    if drawn:
        keyboard += [
            [button('🎁 Кому я дарю', f'rc:{group_id}')],
            [button('💬 Мой получатель', f'ch:{group_id}:giver'), button('💬 Мой Санта', f'ch:{group_id}:recipient')],
            [button('📦 Статусы', f'st:{group_id}'), button('🎉 Раскрытие', f'rv:{group_id}')],
        ]
    keyboard.append([button('📝 Мой вишлист', f'wl:{group_id}'), button('👥 Участники', f'mb:{group_id}')])
    if not drawn:
        keyboard.append([button('🔗 Пригласить', f'inv:{group_id}')])
    if organizer:
        if not drawn:
            keyboard.append([button('🎲 Жеребьёвка', f'dr:{group_id}'), button('🚫 Исключения', f'ex:{group_id}')])
        keyboard.append([button('📊 Прогресс', f'pg:{group_id}'), button('🗑 Удалить группу', f'del:{group_id}')])
    keyboard.append([button('⬅️ Мои группы', 'groups'), *MENU_ROW])
    ctx.send('\n'.join(lines), keyboard)


# ── Создание ────────────────────────────────────────────────────

@on_callback('new')
def new_group(ctx):
    ctx.set_state('new_name')
    ctx.send('Как назовём группу? (например «Офис» или «Семья»)', [CANCEL_ROW])


@on_step('new_name')
def new_name(ctx, data, value):
    if not value.strip() or len(value.strip()) > 60:
        ctx.send('Название — от 1 до 60 символов.', [CANCEL_ROW])
        return
    ctx.set_state('new_budget', name=value.strip())
    presets = [button(text.money(amount * 100, 'KZT'), f'in:{amount}') for amount in (3000, 5000, 10000, 15000)]
    ctx.send('Бюджет подарка? Выбери или напиши числом. По умолчанию тенге, можно «3000 RUB» или «30 USD».',
             [presets[:2], presets[2:], CANCEL_ROW])


@on_step('new_budget')
def new_budget(ctx, data, value):
    parsed = text.parse_budget(value)
    if not parsed:
        ctx.send('Не понял сумму. Например: 10000, 3000 RUB, 30 USD.', [CANCEL_ROW])
        return
    ctx.set_state('new_draw', budget_minor=parsed[0], currency=parsed[1], **data)
    ask_draw_date(ctx)


def date_buttons(options):
    return [button(label, f'in:{day.isoformat()}') for label, day in options]


def ask_draw_date(ctx):
    now = text.today()
    quick = date_buttons([('Сегодня', now), ('Завтра', now + timedelta(days=1)),
                          ('Через 3 дня', now + timedelta(days=3)), ('Через неделю', now + timedelta(days=7))])
    ctx.send('Когда жеребьёвка? Напиши дату (25.12) или выбери.\n'
             'В этот день она пройдёт сама, но ты можешь запустить её раньше.',
             [quick[:2], quick[2:], CANCEL_ROW])


@on_step('new_draw')
def new_draw(ctx, data, value):
    day = text.parse_date(value)
    if not day or day < text.today():
        ctx.send('Нужна дата не раньше сегодняшней, например 25.12.', [CANCEL_ROW])
        return
    ctx.set_state('new_exchange', draw_day=day.isoformat(), **data)
    quick = date_buttons([('Через неделю после', day + timedelta(days=7)),
                          ('Через 2 недели', day + timedelta(days=14))])
    new_year = date(day.year, 12, 31)
    if new_year > day:
        quick.append(button('31 декабря', f'in:{new_year.isoformat()}'))
    ctx.send('Когда вручаем подарки? Напиши дату или выбери.', [[b] for b in quick] + [CANCEL_ROW])


@on_step('new_exchange')
def new_exchange(ctx, data, value):
    day = text.parse_date(value)
    draw_day = date.fromisoformat(data['draw_day'])
    if not day or day < draw_day:
        ctx.send(f'Нужна дата не раньше жеребьёвки ({draw_day:%d.%m.%Y}).', [CANCEL_ROW])
        return
    group = ctx.api('POST', '/groups', json={
        'name': data['name'], 'budget_minor': data['budget_minor'], 'currency': data['currency'],
        'draw_at': text.noon_iso(draw_day), 'exchange_at': text.noon_iso(day),
    })['group']
    ctx.clear_state()
    show_invite(ctx, group['id'], 'Группа создана! Теперь позови участников.')


# ── Приглашение и вступление ────────────────────────────────────

@on_callback('inv')
def show_invite(ctx, group_id, header=None):
    group = get_group(ctx, group_id)
    code = group['invite_code']
    bot_link = f'https://t.me/{text.bot_username()}?start=join_{code}'
    lines = [header, ''] if header else []
    lines += [f'Приглашение в «{group["name"]}»', '', f'Код: {code}', f'В Telegram: {bot_link}']
    web = text.app_url(f'/join/{code}')
    if web:
        lines.append(f'На сайте: {web}')
    share = 'https://t.me/share/url?' + urlencode(
        {'url': bot_link, 'text': f'Присоединяйся к Тайному Санте «{group["name"]}»! Код: {code}'})
    ctx.send('\n'.join(lines), [[link_button('📨 Переслать друзьям', share)], back_row(group_id)])


@on_callback('code')
def ask_code(ctx):
    ctx.set_state('join_code')
    ctx.send('Напиши код приглашения (6 символов).', [CANCEL_ROW])


@on_step('join_code')
def join_code(ctx, data, value):
    try:
        show_invitation(ctx, value)
    except ApiFailed as error:
        if error.status != 404:
            raise
        ctx.send(error.message, [CANCEL_ROW])


def show_invitation(ctx, code):
    code = ''.join(c for c in code if c.isascii() and c.isalnum()).upper()[:12] or '-'
    invite = ctx.api('GET', f'/invitations/{code}')['invitation']
    ctx.clear_state()
    if invite['already_member']:
        show_group(ctx, invite['group_id'], 'Ты уже в этой группе.')
        return
    body = (f'Тебя зовут в «{invite["group_name"]}»\n'
            f'Организатор: {invite["organizer_name"]}\n'
            f'Бюджет: до {text.money(invite["budget_minor"], invite["currency"])}\n'
            f'Участников: {invite["member_count"]}')
    if not invite['joinable']:
        ctx.send(f'{body}\n\nЖеребьёвка уже прошла, вступить нельзя.', [MENU_ROW])
        return
    ctx.send(body, [[button('🎄 Вступить', f'join:{code}')], MENU_ROW])


@on_callback('join')
def join(ctx, code):
    group = ctx.api('POST', '/groups/join', json={'code': code})['group']
    show_group(ctx, group['id'], 'Добро пожаловать! 🎉')


# ── Участники ───────────────────────────────────────────────────

def get_members(ctx, group_id):
    return ctx.api('GET', f'/groups/{group_id}/members')['members']


@on_callback('mb')
def show_members(ctx, group_id, header=None):
    group = get_group(ctx, group_id)
    members = get_members(ctx, group_id)
    lines = [header, ''] if header else []
    lines.append(f'👥 Участники «{group["name"]}»:')
    keyboard = []
    for member in members:
        mark = '✅' if member['wishlist_filled'] else '⏳'
        role = ' 👑' if member['role'] == 'organizer' else ''
        me = ' (ты)' if member['is_me'] else ''
        lines.append(f'{mark} {member["display_name"]}{role}{me}')
        if group['my_role'] == 'organizer' and not member['wishlist_filled'] and not member['is_me']:
            keyboard.append([button(f'🔔 Напомнить: {member["display_name"][:30]}',
                                    f'nu:{group_id}:{member["user_id"]}')])
    lines += ['', '✅ вишлист заполнен, ⏳ ещё нет']
    ctx.send('\n'.join(lines), keyboard[:40] + [back_row(group_id)])


@on_callback('nu')
def nudge(ctx, group_id, user_id):
    ctx.api('POST', f'/groups/{group_id}/members/{user_id}/nudge')
    show_members(ctx, group_id, 'Напоминание отправлено.')


# ── Исключения ──────────────────────────────────────────────────

def get_exclusions(ctx, group_id):
    return ctx.api('GET', f'/groups/{group_id}/exclusions')['exclusions']


def put_exclusions(ctx, group_id, items):
    ctx.api('PUT', f'/groups/{group_id}/exclusions',
            json={'exclusions': [{'user_ids': item['user_ids']} for item in items]})


@on_callback('ex')
def show_exclusions(ctx, group_id, header=None):
    items = get_exclusions(ctx, group_id)
    names = {m['user_id']: m['display_name'] for m in get_members(ctx, group_id)}
    lines = [header, ''] if header else []
    lines.append('🚫 Кто не дарит друг другу (пара, семья):')
    keyboard = []
    for number, item in enumerate(items, 1):
        lines.append(f'{number}. ' + ', '.join(names.get(i, 'кто-то') for i in item['user_ids']))
        keyboard.append([button(f'❌ Убрать связку {number}', f'xd:{group_id}:{item["id"]}')])
    if not items:
        lines.append('Пока исключений нет.')
    keyboard = keyboard[:40] + [[button('➕ Добавить связку', f'xn:{group_id}')], back_row(group_id)]
    ctx.send('\n'.join(lines), keyboard)


@on_callback('xd')
def drop_exclusion(ctx, group_id, exclusion_id):
    items = get_exclusions(ctx, group_id)
    put_exclusions(ctx, group_id, [item for item in items if item['id'] != exclusion_id])
    show_exclusions(ctx, group_id, 'Связка убрана.')


def show_picker(ctx, group_id, picked):
    members = get_members(ctx, group_id)
    keyboard = [[button(('☑️ ' if m['user_id'] in picked else '⬜ ') + m['display_name'][:40],
                        f'xt:{group_id}:{m["user_id"]}')] for m in members][:90]
    keyboard.append([button('💾 Сохранить связку', f'xs:{group_id}')])
    keyboard.append([button('Отмена', f'ex:{group_id}')])
    ctx.send('Отметь двоих или больше — они не будут дарить друг другу.', keyboard)


@on_callback('xn')
def new_exclusion(ctx, group_id):
    get_exclusions(ctx, group_id)  # только организатор
    ctx.set_state('exclusion', group_id=group_id, picked=[])
    show_picker(ctx, group_id, [])


def picked_for(ctx, group_id):
    step, data = ctx.state()
    return data['picked'] if step == 'exclusion' and data['group_id'] == group_id else None


@on_callback('xt', keep_state=True)
def toggle_member(ctx, group_id, user_id):
    picked = picked_for(ctx, group_id)
    if picked is None:
        show_exclusions(ctx, group_id, 'Выбор устарел, начни заново.')
        return
    picked = [i for i in picked if i != user_id] if user_id in picked else picked + [user_id]
    ctx.set_state('exclusion', group_id=group_id, picked=picked)
    show_picker(ctx, group_id, picked)


@on_callback('xs', keep_state=True)
def save_exclusion(ctx, group_id):
    picked = picked_for(ctx, group_id)
    if picked is None:
        show_exclusions(ctx, group_id, 'Выбор устарел, начни заново.')
        return
    if len(picked) < 2:
        ctx.send('Нужно отметить хотя бы двоих.')
        return
    put_exclusions(ctx, group_id, get_exclusions(ctx, group_id) + [{'user_ids': picked}])
    ctx.clear_state()
    show_exclusions(ctx, group_id, 'Связка сохранена.')


@on_step('exclusion')
def exclusion_hint(ctx, data, value):
    ctx.send('Отмечай участников кнопками выше.', [[button('Отмена', f'ex:{data["group_id"]}')]])


# ── Жеребьёвка, прогресс, удаление ──────────────────────────────

@on_callback('dr')
def ask_draw(ctx, group_id):
    group = get_group(ctx, group_id)
    ctx.send(f'Запустить жеребьёвку в «{group["name"]}»? Участников: {group["member_count"]}.\n'
             'После этого никто новый не вступит, а переделать пары нельзя.',
             [[button('🎲 Запустить', f'dry:{group_id}')], back_row(group_id)])


@on_callback('dry')
def run_draw(ctx, group_id):
    try:
        ctx.api('POST', f'/groups/{group_id}/draw')
    except ApiFailed as error:
        if error.code != 'draw_impossible':
            raise
        ctx.send(f'🙈 {error.message}',
                 [[button('🚫 Исключения', f'ex:{group_id}'), button('🔗 Пригласить', f'inv:{group_id}')],
                  back_row(group_id)])
        return
    show_group(ctx, group_id, '🎲 Жеребьёвка прошла! Все участники получат уведомление.')


@on_callback('pg')
def show_progress(ctx, group_id):
    progress = ctx.api('GET', f'/groups/{group_id}/progress')['progress']
    total = progress['total']
    ctx.send('📊 Общий прогресс, без имён пар:\n'
             f'🛍 Куплено: {progress["purchased"]} из {total}\n'
             f'📦 Получено: {progress["received"]} из {total}',
             [[button('🔄 Обновить', f'pg:{group_id}')], back_row(group_id)])


@on_callback('del')
def ask_delete(ctx, group_id):
    group = get_group(ctx, group_id)
    ctx.send(f'Удалить «{group["name"]}» вместе с вишлистами, перепиской и парами? Отменить нельзя.',
             [[button('Да, удалить', f'dely:{group_id}')], back_row(group_id)])


@on_callback('dely')
def delete(ctx, group_id):
    ctx.api('DELETE', f'/groups/{group_id}')
    list_groups(ctx)
