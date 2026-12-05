import { http, HttpResponse } from 'msw';
import { db, save, uid } from '../db';
import { API, fail, issueTokens, latency, userDto, viewer } from './utils';

interface Credentials {
  identifier?: string;
  email?: string;
  password?: string;
  full_name?: string;
}

export const authHandlers = [
  http.post(`${API}/auth/register`, async ({ request }) => {
    await latency();
    const body = (await request.json()) as Credentials;
    const email = (body.email ?? body.identifier ?? '').trim().toLowerCase();
    if (!email.includes('@')) return fail(400, 'Неверный формат email');
    if (!body.password || body.password.length < 6)
      return fail(400, 'Пароль должен содержать минимум 6 символов');
    if (db().users.some((user) => user.email === email))
      return fail(400, 'Пользователь с таким email уже существует');
    const user = {
      id: uid(),
      email,
      password: body.password,
      full_name: body.full_name?.trim() || email.split('@')[0]!,
      avatar_ornament: null,
      notification_channel: 'email' as const,
    };
    db().users.push(user);
    save();
    return HttpResponse.json({ user: userDto(user), ...issueTokens(user) }, { status: 201 });
  }),

  http.post(`${API}/auth/login`, async ({ request }) => {
    await latency();
    const body = (await request.json()) as Credentials;
    const email = (body.email ?? body.identifier ?? '').trim().toLowerCase();
    const user = db().users.find((item) => item.email === email);
    if (!user || user.password !== body.password) return fail(401, 'Неверные данные для входа');
    return HttpResponse.json({ user: userDto(user), ...issueTokens(user) });
  }),

  http.post(`${API}/auth/refresh`, ({ request }) => {
    const match = /^Bearer mock-refresh\.(.+)$/.exec(request.headers.get('Authorization') ?? '');
    const user = match && db().users.find((item) => item.id === match[1]);
    if (!user) return fail(401, 'Сессия истекла');
    return HttpResponse.json({ access_token: issueTokens(user).access_token });
  }),

  http.get(`${API}/auth/me`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    return HttpResponse.json({ data: { user: userDto(me) } });
  }),

  http.put(`${API}/auth/profile`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const body = (await request.json()) as { full_name?: string; avatar_ornament?: number | null };
    if (body.full_name !== undefined) {
      const name = body.full_name.trim();
      if (!name) return fail(400, 'Имя не может быть пустым');
      me.full_name = name.slice(0, 60);
    }
    if (body.avatar_ornament !== undefined) {
      me.avatar_ornament = body.avatar_ornament;
      me.avatar_url = null;
    }
    save();
    return HttpResponse.json({ user: userDto(me) });
  }),

  http.put(`${API}/auth/notifications`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const body = (await request.json()) as { notification_channel: 'email' | 'telegram' | 'none' };
    if (body.notification_channel === 'telegram' && !me.telegram_id)
      return fail(409, 'Сначала подключи Telegram', 'telegram_not_connected');
    me.notification_channel = body.notification_channel;
    save();
    return HttpResponse.json({ user: userDto(me) });
  }),

  http.post(`${API}/auth/avatar`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof Blob) || !file.type.startsWith('image/'))
      return fail(400, 'Нужна картинка', 'validation');
    if (file.size > 300_000) return fail(400, 'Фото слишком большое', 'validation');
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
    me.avatar_url = `data:${file.type};base64,${btoa(binary)}`;
    save();
    return HttpResponse.json({ user: userDto(me) });
  }),

  http.delete(`${API}/auth/deactivate`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const data = db();
    data.users = data.users.filter((user) => user.id !== me.id);
    for (const group of data.groups) {
      // До жеребьёвки — просто выходим из группы. После — место в парах остаётся, имя заменяется.
      if (!group.assignments) group.member_ids = group.member_ids.filter((id) => id !== me.id);
    }
    save();
    return HttpResponse.json({ message: 'Аккаунт удален' });
  }),
];
