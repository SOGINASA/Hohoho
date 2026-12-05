"""Свой вишлист: желания (с подтягиванием товара по ссылке), «что не дарить», интересы, размеры."""
from bot import text
from bot.core import ApiFailed, button, on_callback, on_step
from bot.groups import back_row

EMPTY = '-'
FIELDS = {
    'dng': ('do_not_gift', 'Что точно не дарить? Напиши одним сообщением.'),
    'int': ('interests', 'Чем увлекаешься? Это поможет Санте.'),
}
SIZE_LABELS = (('clothing', 'одежда'), ('shoes', 'обувь'), ('ring', 'кольцо'))


def format_wishlist(wishlist):
    """Общий вид и для своего вишлиста, и для вишлиста получателя."""
    lines = []
    for number, item in enumerate(wishlist['items'], 1):
        price = f' — {text.money(item["price_minor"], item["currency"])}' \
            if item['price_minor'] and item['currency'] else ''
        lines.append(f'{number}. {item["title"]}{price}')
        if item['comment']:
            lines.append(f'   {item["comment"]}')
        if item['url']:
            lines.append(f'   {item["url"]}')
    if not wishlist['items']:
        lines.append('Желаний пока нет.')
    sizes = ', '.join(f'{label} {wishlist["sizes"][key]}' for key, label in SIZE_LABELS if wishlist['sizes'][key])
    extra = [('🚫 Не дарить', wishlist['do_not_gift']), ('⭐ Интересы', wishlist['interests']), ('📏 Размеры', sizes)]
    lines += [''] + [f'{label}: {value or "—"}' for label, value in extra]
    return '\n'.join(lines)


def get_wishlist(ctx, group_id):
    return ctx.api('GET', f'/groups/{group_id}/wishlist')['wishlist']


def cancel_row(group_id):
    return [button('Отмена', f'wl:{group_id}')]


@on_callback('wl')
def show_wishlist(ctx, group_id, header=None):
    wishlist = get_wishlist(ctx, group_id)
    body = f'📝 Мой вишлист\n\n{format_wishlist(wishlist)}'
    keyboard = [[button('➕ Добавить желание', f'wa:{group_id}')]]
    if wishlist['items']:
        keyboard[0].append(button('➖ Убрать', f'wr:{group_id}'))
    keyboard += [
        [button('🚫 Не дарить', f'wf:{group_id}:dng'), button('⭐ Интересы', f'wf:{group_id}:int')],
        [button('📏 Размеры', f'ws:{group_id}')],
        back_row(group_id),
    ]
    ctx.send(f'{header}\n\n{body}' if header else body, keyboard)


# ── Новое желание: название или ссылка → комментарий → ссылка ──

@on_callback('wa')
def add_wish(ctx, group_id):
    get_wishlist(ctx, group_id)
    ctx.set_state('wish_title', group_id=group_id)
    ctx.send('Что хочешь? Напиши название или пришли ссылку на товар — название и цену подтяну сам.',
             [cancel_row(group_id)])


@on_step('wish_title')
def wish_title(ctx, data, value):
    group_id = data['group_id']
    value = value.strip()
    if not value:
        return
    if text.looks_like_link(value):
        try:
            preview = ctx.api('POST', '/link-preview', json={'url': value})['preview']
        except ApiFailed as error:
            if error.code == 'preview_unavailable':  # ссылку запоминаем, название спросим
                ctx.set_state('wish_title', group_id=group_id, url=value)
            ctx.send(error.message, [cancel_row(group_id)])
            return
        item = {'title': preview['title'], 'url': value, 'price_minor': preview['price_minor'],
                'currency': preview['currency'], 'image_url': preview['image_url']}
        found = f'Нашёл: {preview["title"]}'
        if preview['price_minor']:
            found += f' — {text.money(preview["price_minor"], preview["currency"])}'
    else:
        item = {'title': value[:120], 'url': data.get('url')}
        found = f'Записал: {item["title"]}'
    ctx.set_state('wish_comment', group_id=group_id, item=item)
    ctx.send(f'{found}\n\nДобавить комментарий (цвет, модель)? Напиши его или пропусти.',
             [[button('Пропустить', f'in:{EMPTY}')], cancel_row(group_id)])


@on_step('wish_comment')
def wish_comment(ctx, data, value):
    item = {**data['item'], 'comment': '' if value.strip() == EMPTY else value}
    if item.get('url'):
        save_wish(ctx, data['group_id'], item)
        return
    ctx.set_state('wish_url', group_id=data['group_id'], item=item)
    ctx.send('Есть ссылка на товар? Пришли её или пропусти.',
             [[button('Пропустить', f'in:{EMPTY}')], cancel_row(data['group_id'])])


@on_step('wish_url')
def wish_url(ctx, data, value):
    item = {**data['item'], 'url': None if value.strip() == EMPTY else value.strip()}
    save_wish(ctx, data['group_id'], item)


def save_wish(ctx, group_id, item):
    # Плохая ссылка — API откажет, а шаг останется: можно прислать другую
    ctx.api('POST', f'/groups/{group_id}/wishlist/items', json=item)
    ctx.clear_state()
    show_wishlist(ctx, group_id, 'Добавил в вишлист ✨')


@on_callback('wr')
def choose_removal(ctx, group_id):
    items = get_wishlist(ctx, group_id)['items']
    keyboard = [[button(f'❌ {item["title"][:50]}', f'wd:{group_id}:{item["id"]}')] for item in items]
    ctx.send('Что убрать?', keyboard + [cancel_row(group_id)])


@on_callback('wd')
def remove_wish(ctx, group_id, item_id):
    ctx.api('DELETE', f'/groups/{group_id}/wishlist/items/{item_id}')
    show_wishlist(ctx, group_id, 'Убрал.')


# ── Предпочтения ────────────────────────────────────────────────

@on_callback('wf')
def ask_field(ctx, group_id, field):
    get_wishlist(ctx, group_id)
    ctx.set_state('wish_field', group_id=group_id, field=field)
    ctx.send(FIELDS[field][1], [[button('Очистить', f'in:{EMPTY}')], cancel_row(group_id)])


@on_step('wish_field')
def save_field(ctx, data, value):
    key = FIELDS[data['field']][0]
    save_preferences(ctx, data['group_id'], {key: '' if value.strip() == EMPTY else value})


@on_callback('ws')
def ask_sizes(ctx, group_id):
    get_wishlist(ctx, group_id)
    ctx.set_state('wish_sizes', group_id=group_id)
    ctx.send('Напиши размеры через запятую: одежда, обувь, кольцо.\n'
             'Например: M, 42, 17. Чего не хочешь указывать — ставь «-».',
             [[button('Очистить', f'in:{EMPTY}')], cancel_row(group_id)])


@on_step('wish_sizes')
def save_sizes(ctx, data, value):
    parts = [part.strip() for part in value.split(',')] + ['', '', '']
    sizes = {key: '' if part == EMPTY else part for (key, _), part in zip(SIZE_LABELS, parts)}
    save_preferences(ctx, data['group_id'], {'sizes': sizes})


def save_preferences(ctx, group_id, body):
    ctx.api('PUT', f'/groups/{group_id}/wishlist/preferences', json=body)
    ctx.clear_state()
    show_wishlist(ctx, group_id, 'Сохранил.')
