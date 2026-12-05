"""Уведомление в Telegram: тот же текст без имён, плюс кнопки сразу в нужное место."""
from models import db, BotSession, Group
from bot import text
from bot.core import button, link_button, send

# вид уведомления → (подпись кнопки, куда ведёт)
ACTIONS = {
    'draw': ('🎁 Кому я дарю', 'rc:{}'),
    'message_from_santa': ('💬 Чат с Сантой', 'ch:{}:recipient'),
    'message_from_recipient': ('💬 Чат с получателем', 'ch:{}:giver'),
    'nudge': ('📝 Мой вишлист', 'wl:{}'),
    'thanks': ('💌 Прочитать', 'st:{}'),
    'draw_failed': ('🚫 Исключения', 'ex:{}'),
    'exchange': ('🎄 Открыть группу', 'g:{}'),
}
CHAT_SIDES = {'message_from_santa': 'recipient', 'message_from_recipient': 'giver'}


def close_other_chat(telegram_id, events):
    """
    Открыт чат с одним, а пришло сообщение от другого: закрываем, чтобы ответ,
    набранный не глядя, не ушёл не тому. Нужный чат открывается кнопкой.
    """
    session = db.session.get(BotSession, telegram_id)
    if not session or session.step != 'chat':
        return False
    here = (session.data.get('group_id'), session.data.get('side'))
    if all((group_id, CHAT_SIDES[kind]) == here for kind, group_id in events if kind in CHAT_SIDES):
        return False
    db.session.delete(session)
    return True


def notification(user, body, events=()):
    closed = close_other_chat(user.telegram_id, events)
    keyboard = {}
    for kind, group_id in events:
        group = db.session.get(Group, group_id) if group_id else None
        if group and kind in ACTIONS:
            label, target = ACTIONS[kind]
            data = target.format(group.id)
            keyboard[data] = [button(f'{label} · {group.name[:25]}', data)]
    rows = list(keyboard.values())[:20]
    if text.app_url():
        rows.append([link_button('🌐 Открыть приложение', text.app_url())])
    if closed:
        body += '\n\nОткрытый чат закрыт, чтобы ответ не ушёл не туда. Выбери нужный кнопкой.'
    send(user.telegram_id, body, rows or None)
