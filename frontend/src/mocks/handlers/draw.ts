import { http, HttpResponse } from 'msw';
import { performDraw } from '../assign';
import { db } from '../db';
import { API, fail, groupDto, guardGroup, latency } from './utils';

export const drawHandlers = [
  http.post(`${API}/groups/:groupId/draw`, async ({ request, params }) => {
    await latency();
    await latency(); // жеребьёвка — заметное ожидание, пусть шапка успеет потрястись
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (group.organizer_id !== me.id)
      return fail(403, 'Запустить жеребьёвку может только организатор', 'forbidden');
    if (group.assignments) return fail(409, 'Жеребьёвка уже прошла', 'conflict');
    const result = performDraw(group);
    if (!result.ok) return fail(422, result.reason, 'draw_impossible');
    // В ответе нет пар — даже организатор видит только своего получателя через /recipient
    return HttpResponse.json({ group: groupDto(group, me) });
  }),

  /** Только свой получатель. Чужие пары не отдаются никому, включая организатора. */
  http.get(`${API}/groups/:groupId/recipient`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    const recipientId = group.assignments?.[me.id];
    if (!recipientId) return fail(404, 'Жеребьёвки ещё не было', 'not_drawn');
    const user = db().users.find((item) => item.id === recipientId);
    const wishlist = db().wishlists[`${group.id}:${recipientId}`] ?? {
      items: [],
      do_not_gift: '',
      sizes: { clothing: null, shoes: null, ring: null },
    };
    return HttpResponse.json({
      recipient: {
        display_name: user?.full_name ?? 'Удалённый участник',
        avatar_ornament: user?.avatar_ornament ?? null,
        avatar_url: user?.avatar_url ?? null,
        wishlist,
      },
    });
  }),
];
