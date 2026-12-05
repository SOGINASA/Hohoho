import { http, HttpResponse } from 'msw';
import { save, type DbGroup } from '../db';
import { API, fail, guardGroup, latency } from './utils';

const giverOf = (group: DbGroup, recipientId: string) =>
  Object.entries(group.assignments ?? {}).find(([, recipient]) => recipient === recipientId)?.[0];

const statuses = (group: DbGroup, meId: string) => {
  const giver = giverOf(group, meId);
  const recipient = group.assignments?.[meId];
  return {
    outgoing: group.gifts[meId] ?? 'pending',
    incoming: (giver && group.gifts[giver]) ?? 'pending',
    // Санта видит спасибо от своего получателя; получатель — что он уже поблагодарил
    thanks_received: (recipient && group.thanks?.[recipient]) || null,
    thanks_sent: group.thanks?.[meId] ?? null,
  };
};

export const giftsHandlers = [
  http.get(`${API}/groups/:groupId/gifts`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    return HttpResponse.json({ gifts: statuses(guard.group, guard.me.id) });
  }),

  /** «Куплено» относится к исходящему подарку */
  http.post(`${API}/groups/:groupId/gifts/outgoing/purchased`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (!group.assignments) return fail(409, 'Жеребьёвки ещё не было', 'conflict');
    if (group.gifts[me.id] !== 'received') group.gifts[me.id] = 'purchased';
    save();
    return HttpResponse.json({ gifts: statuses(group, me.id) });
  }),

  /** «Получено» — к входящему: отмечает получатель */
  http.post(`${API}/groups/:groupId/gifts/incoming/received`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    const giver = giverOf(group, me.id);
    if (!giver) return fail(409, 'Жеребьёвки ещё не было', 'conflict');
    group.gifts[giver] = 'received';
    save();
    return HttpResponse.json({ gifts: statuses(group, me.id) });
  }),
];
