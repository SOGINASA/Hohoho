"""
Анонимный чат в боте. Пока чат открыт, обычные сообщения уходят собеседнику.
Имя Санты и точное время его сообщений получателю не отдаёт сам API.
"""
from bot import text
from bot.core import button, on_callback, on_step
from bot.groups import back_row, get_group

SHOWN = 15


def chat_keyboard(group_id, side):
    return [[button('🔄 Обновить', f'ch:{group_id}:{side}'), button('✖️ Закрыть чат', f'g:{group_id}')]]


@on_callback('ch')
def open_chat(ctx, group_id, side):
    group = get_group(ctx, group_id)
    conversations = ctx.api('GET', f'/groups/{group_id}/conversations')['conversations']
    chat = next((c for c in conversations if c['my_role'] == side), None)
    if not chat:
        ctx.send('Чат появится после жеребьёвки.', [back_row(group_id)])
        return
    other = chat['counterpart_name'] or 'Санта'
    title = f'получатель — {other}' if side == 'giver' else 'твой Санта'
    addressee = f'получателю ({other})' if side == 'giver' else 'Санте'

    messages = ctx.api('GET', f'/conversations/{chat["id"]}/messages')['messages'][-SHOWN:]
    ctx.api('POST', f'/conversations/{chat["id"]}/read')
    lines = [f'💬 «{group["name"]}»: {title}', '']
    for message in messages:
        author = 'Ты' if message['mine'] else other
        lines.append(f'[{text.message_time(message["sent_at"], group["timezone"])}] {author}: {message["text"]}')
    if not messages:
        lines.append('Сообщений пока нет.')
    lines += ['', f'✍️ Напиши — отправлю {addressee}. ' +
              ('Получатель не узнает, кто пишет.' if side == 'giver' else '')]
    ctx.set_state('chat', group_id=group_id, conversation_id=chat['id'], side=side, addressee=addressee)
    ctx.send('\n'.join(lines).rstrip(), chat_keyboard(group_id, side))


@on_step('chat')
def send_message(ctx, data, value):
    if not value.strip():
        return
    ctx.api('POST', f'/conversations/{data["conversation_id"]}/messages',
            json={'text': value, 'client_id': f'tg-{ctx.message_id}'})
    ctx.set_state('chat', **data)  # продлеваем открытый чат
    ctx.send(f'✅ Отправлено {data["addressee"]}', chat_keyboard(data['group_id'], data['side']))
