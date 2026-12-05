import { http, HttpResponse } from 'msw';
import { db, save, uid, type DbUser } from '../db';
import { API, fail, issueTokens, latency, userDto, viewer } from './utils';

/** Ссылки на бота, которые ждут нажатия «Start». В моке бот «нажимает» сам через несколько секунд. */
const pending = new Map<string, number>();
const AUTO_CONNECT_MS = import.meta.env.MODE === 'test' ? 0 : 4000;

function settle(user: DbUser) {
  const startedAt = pending.get(user.id);
  if (startedAt !== undefined && Date.now() - startedAt >= AUTO_CONNECT_MS) {
    user.telegram_id = `tg-${user.id}`;
    pending.delete(user.id);
    save();
  }
}

/** user из initData: в моке без проверки подписи. Бэкенд обязан проверить hash по токену бота. */
function telegramUser(initData: string) {
  const params = new URLSearchParams(initData);
  try {
    const user = JSON.parse(params.get('user') ?? 'null') as {
      id?: number;
      first_name?: string;
      last_name?: string;
    } | null;
    return user?.id ? user : null;
  } catch {
    return null;
  }
}

export const telegramHandlers = [
  /** Перехватываем /auth/me раньше основного обработчика, чтобы досчитать привязку */
  http.get(`${API}/auth/me`, ({ request }) => {
    const me = viewer(request);
    if (me) settle(me);
    return undefined;
  }),

  http.post(`${API}/auth/telegram/link`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    pending.set(me.id, Date.now());
    const token = uid();
    return HttpResponse.json({
      url: `https://t.me/hohoho_santa_bot?start=link_${token}`,
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
  }),

  http.delete(`${API}/auth/telegram/link`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    pending.delete(me.id);
    me.telegram_id = null;
    if (me.notification_channel === 'telegram') me.notification_channel = 'email';
    save();
    return HttpResponse.json({ user: userDto(me) });
  }),

  /** Вход из Telegram Mini App: находим по telegram_id или создаём аккаунт */
  http.post(`${API}/auth/telegram`, async ({ request }) => {
    await latency();
    const body = (await request.json()) as { init_data?: string };
    const tg = telegramUser(body.init_data ?? '');
    if (!tg) return fail(401, 'Telegram не подтвердил вход', 'telegram_invalid');
    const telegramId = String(tg.id);
    let user = db().users.find((item) => item.telegram_id === telegramId);
    if (!user) {
      user = {
        id: uid(),
        email: `tg${telegramId}@telegram.local`,
        password: uid(),
        full_name: [tg.first_name, tg.last_name].filter(Boolean).join(' ') || 'Санта',
        avatar_ornament: null,
        notification_channel: 'telegram',
        telegram_id: telegramId,
      };
      db().users.push(user);
      save();
    }
    return HttpResponse.json({ user: userDto(user), ...issueTokens(user) });
  }),
];
