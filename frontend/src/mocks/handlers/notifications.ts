import { http, HttpResponse } from 'msw';
import { db, save, type DbGroup, type DbUser } from '../db';
import { API, fail, latency, phase, viewer } from './utils';

/**
 * Мок не хранит события — собирает их из состояния групп: жеребьёвка, вишлист, спасибо.
 * id стабильны, чтобы «прочитано» не сбрасывалось после перезагрузки.
 */
function hash(text: string) {
  let value = 0;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 1_000_000_007;
  return value;
}

function events(me: DbUser) {
  const list: { id: number; kind: string; text: string; group: DbGroup; created_at: string }[] = [];
  for (const group of db().groups.filter((item) => item.member_ids.includes(me.id))) {
    if (group.assignments)
      list.push({
        id: hash(`draw:${group.id}:${me.id}`),
        kind: 'draw',
        text: 'Жеребьёвка прошла. Открой приложение и узнай, кому даришь.',
        group,
        created_at: group.draw_at,
      });
    if (
      group.thanks &&
      Object.keys(group.thanks).some((recipient) => group.assignments?.[me.id] === recipient)
    )
      list.push({
        id: hash(`thanks:${group.id}:${me.id}`),
        kind: 'thanks',
        text: 'Тебе сказали спасибо за подарок.',
        group,
        created_at: new Date(Math.min(Date.now(), Date.parse(group.exchange_at))).toISOString(),
      });
    if (phase(group) === 'gathering' && !db().wishlists[`${group.id}:${me.id}`]?.items.length)
      list.push({
        id: hash(`nudge:${group.id}:${me.id}`),
        kind: 'nudge',
        text: 'Напоминание: заполни вишлист, чтобы Санте было проще.',
        group,
        created_at: new Date(Date.now() - 3 * 3_600_000).toISOString(),
      });
  }
  return list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

const seenIds = (me: DbUser) => db().notifications_seen?.[me.id] ?? [];

export const notificationsHandlers = [
  http.get(`${API}/notifications`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти', 'unauthorized');
    const seen = seenIds(me);
    const items = events(me).map((event) => ({
      id: event.id,
      kind: event.kind,
      text: event.text,
      group_id: event.group.id,
      group_name: event.group.name,
      created_at: event.created_at,
      unread: !seen.includes(event.id),
    }));
    return HttpResponse.json({
      notifications: items,
      unread_count: items.filter((item) => item.unread).length,
    });
  }),

  http.post(`${API}/notifications/read`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти', 'unauthorized');
    const state = db();
    state.notifications_seen = {
      ...state.notifications_seen,
      [me.id]: events(me).map((event) => event.id),
    };
    save();
    return new HttpResponse(null, { status: 204 });
  }),

  // Настоящий пуш в моках недоступен: корневую область service worker занимает сам мок
  http.get(`${API}/push/config`, () => HttpResponse.json({ web_public_key: null, apns: false })),
];
