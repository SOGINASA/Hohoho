import { http, HttpResponse } from 'msw';
import { db, save, uid, type DbConversation, type DbGroup, type DbMessage } from '../db';
import { API, fail, guardGroup, latency, now, userName, viewer } from './utils';

const FIVE_MIN = 5 * 60_000;

/** Время сообщений Санты получатель видит округлённым до 5 минут (раздел 7, п. 28) */
const visibleTime = (message: DbMessage, viewerSide: 'giver' | 'recipient') =>
  viewerSide === 'recipient' && message.from === 'giver'
    ? new Date(Math.floor(Date.parse(message.sent_at) / FIVE_MIN) * FIVE_MIN).toISOString()
    : message.sent_at;

function findConversation(request: Request, conversationId: string) {
  const me = viewer(request);
  if (!me) return { error: fail(401, 'Нужно войти') } as const;
  for (const group of db().groups) {
    const conversation = group.conversations.find((item) => item.id === conversationId);
    if (!conversation) continue;
    const side =
      conversation.giver_id === me.id ? 'giver' : conversation.recipient_id === me.id ? 'recipient' : null;
    // Чужая переписка и несуществующая неотличимы снаружи
    if (!side) break;
    return { me, group, conversation, side } as const;
  }
  return { error: fail(404, 'Переписка не найдена', 'not_found') } as const;
}

const unread = (conversation: DbConversation, side: 'giver' | 'recipient') => {
  const readAt = conversation.read_at[side];
  return conversation.messages.filter(
    (message) => message.from !== side && (!readAt || Date.parse(message.sent_at) > Date.parse(readAt)),
  ).length;
};

const conversationDto = (group: DbGroup, conversation: DbConversation, side: 'giver' | 'recipient') => ({
  id: conversation.id,
  my_role: side,
  counterpart_name: side === 'giver' ? userName(conversation.recipient_id) : null,
  mitten: conversation.mitten,
  unread_count: unread(conversation, side),
  last_message_at: conversation.messages.at(-1) ? visibleTime(conversation.messages.at(-1)!, side) : null,
  group_id: group.id,
});

export const chatHandlers = [
  http.get(`${API}/groups/:groupId/conversations`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    const mine = group.conversations.flatMap((conversation) =>
      conversation.giver_id === me.id
        ? [conversationDto(group, conversation, 'giver')]
        : conversation.recipient_id === me.id
          ? [conversationDto(group, conversation, 'recipient')]
          : [],
    );
    mine.sort((a) => (a.my_role === 'giver' ? -1 : 1));
    return HttpResponse.json({ conversations: mine });
  }),

  http.get(`${API}/conversations/:conversationId/messages`, async ({ request, params }) => {
    await latency();
    const found = findConversation(request, String(params.conversationId));
    if ('error' in found) return found.error;
    const { conversation, side } = found;
    const messages = conversation.messages.slice(-200).map((message) => ({
      id: message.id,
      mine: message.from === side,
      text: message.text,
      sent_at: visibleTime(message, side),
      client_id: message.from === side ? message.client_id : null,
    }));
    return HttpResponse.json({ messages, next_cursor: null });
  }),

  http.post(`${API}/conversations/:conversationId/messages`, async ({ request, params }) => {
    await latency();
    const found = findConversation(request, String(params.conversationId));
    if ('error' in found) return found.error;
    const { conversation, side } = found;
    const body = (await request.json()) as { text?: string; client_id?: string };
    const text = (body.text ?? '').trim();
    if (!text) return fail(400, 'Пустое сообщение', 'validation');
    if (text.length > 2000) return fail(400, 'Слишком длинное сообщение', 'validation');
    // Повтор с тем же client_id не создаёт дубль
    const existing =
      body.client_id && conversation.messages.find((message) => message.client_id === body.client_id);
    const message = existing || {
      id: uid(),
      from: side,
      text,
      sent_at: now(),
      client_id: body.client_id ?? null,
    };
    if (!existing) conversation.messages.push(message);
    conversation.read_at[side] = message.sent_at;
    save();
    return HttpResponse.json(
      {
        message: {
          id: message.id,
          mine: true,
          text: message.text,
          sent_at: message.sent_at,
          client_id: message.client_id,
        },
      },
      { status: 201 },
    );
  }),

  http.post(`${API}/conversations/:conversationId/read`, async ({ request, params }) => {
    const found = findConversation(request, String(params.conversationId));
    if ('error' in found) return found.error;
    found.conversation.read_at[found.side] = now();
    save();
    return new HttpResponse(null, { status: 204 });
  }),
];
