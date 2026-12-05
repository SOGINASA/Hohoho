import { delay, HttpResponse } from 'msw';
import { autoDrawIfDue } from '../assign';
import { db, type DbGroup, type DbUser } from '../db';

export const API = '/api';

/** Токены мока: «mock-access.<userId>.<время>» / «mock-refresh.<userId>» */
export const issueTokens = (user: DbUser) => ({
  access_token: `mock-access.${user.id}.${Date.now()}`,
  refresh_token: `mock-refresh.${user.id}`,
});

/** Задержка как у настоящего сервера; в тестах не нужна */
export const latency = () =>
  import.meta.env.MODE === 'test' ? Promise.resolve() : delay(180 + Math.random() * 220);

export const fail = (status: number, error: string, code?: string, details?: Record<string, unknown>) =>
  HttpResponse.json({ error, ...(code ? { code } : {}), ...(details ? { details } : {}) }, { status });

export function viewer(request: Request): DbUser | null {
  const header = request.headers.get('Authorization') ?? '';
  const match = /^Bearer mock-access\.([^.]+)\./.exec(header);
  if (!match) return null;
  return db().users.find((user) => user.id === match[1]) ?? null;
}

export const userDto = (user: DbUser) => ({
  id: user.id,
  email: user.email,
  nickname: null,
  full_name: user.full_name,
  avatar_ornament: user.avatar_ornament,
  avatar_url: user.avatar_url ?? null,
  notification_channel: user.notification_channel,
  telegram_connected: Boolean(user.telegram_id),
  user_type: 'user',
});

export function phase(group: DbGroup): 'gathering' | 'drawn' | 'exchanged' | 'archived' {
  const now = Date.now();
  const exchange = Date.parse(group.exchange_at);
  const exchangeYear = new Date(exchange).getFullYear();
  const archiveAt = Date.parse(
    `${exchangeYear + (new Date(exchange).getMonth() === 11 ? 1 : 0)}-01-08T00:00:00+05:00`,
  );
  if (now >= archiveAt && now > exchange) return 'archived';
  if (now > exchange + 86_400_000) return 'exchanged';
  if (group.assignments) return 'drawn';
  return 'gathering';
}

export const isFilled = (groupId: string, userId: string) => {
  const wishlist = db().wishlists[`${groupId}:${userId}`];
  return Boolean(
    wishlist && (wishlist.items.length || wishlist.do_not_gift.trim() || wishlist.interests?.trim()),
  );
};

export const userName = (id: string) =>
  db().users.find((user) => user.id === id)?.full_name ?? 'Удалённый участник';

export function groupDto(group: DbGroup, me: DbUser) {
  return {
    id: group.id,
    name: group.name,
    budget_minor: group.budget_minor,
    currency: group.currency,
    draw_at: group.draw_at,
    exchange_at: group.exchange_at,
    timezone: group.timezone,
    phase: phase(group),
    my_role: group.organizer_id === me.id ? 'organizer' : 'member',
    member_count: group.member_ids.length,
    invite_code: group.invite_code,
    organizer_name: userName(group.organizer_id),
    my_wishlist_filled: isFilled(group.id, me.id),
    reveal: revealDto(group, me.id),
  };
}

type Guarded = { ok: true; me: DbUser; group: DbGroup } | { ok: false; response: ReturnType<typeof fail> };

/** Пользователь вошёл и состоит в группе. Иначе 401 / 404 / 403. */
export function guardGroup(request: Request, groupId: string | readonly string[] | undefined): Guarded {
  const me = viewer(request);
  if (!me) return { ok: false, response: fail(401, 'Нужно войти', 'unauthorized') };
  const group = db().groups.find((item) => item.id === groupId);
  if (!group) return { ok: false, response: fail(404, 'Группа не найдена', 'not_found') };
  if (!group.member_ids.includes(me.id))
    return {
      ok: false,
      response: fail(403, 'Это не твоя группа. Если тебя звали, попроси ссылку ещё раз.', 'forbidden'),
    };
  autoDrawIfDue(group);
  return { ok: true, me, group };
}

export const now = () => new Date().toISOString();

/** Раскрывать пары можно с момента вручения и только после жеребьёвки */
export const revealAvailable = (group: DbGroup) =>
  Boolean(group.assignments) && Date.now() >= Date.parse(group.exchange_at);

export const revealDto = (group: DbGroup, meId: string) => ({
  revealed: Boolean(group.revealed),
  available: revealAvailable(group),
  votes: group.reveal_votes?.length ?? 0,
  my_vote: group.reveal_votes?.includes(meId) ?? false,
});
