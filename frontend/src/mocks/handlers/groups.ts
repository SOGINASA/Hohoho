import { http, HttpResponse } from 'msw';
import type { Currency } from '@/shared/lib/money';
import { db, inviteCode, save, uid } from '../db';
import { API, fail, groupDto, guardGroup, isFilled, latency, phase, userName, viewer } from './utils';

interface GroupInput {
  name?: string;
  budget_minor?: number;
  currency?: Currency;
  draw_at?: string;
  exchange_at?: string;
}

function validate(input: GroupInput, partial = false): string | null {
  if (!partial || input.name !== undefined) {
    if (!input.name?.trim()) return 'Придумай название группы';
    if (input.name.trim().length > 60) return 'Название длиннее 60 символов';
  }
  if (!partial || input.budget_minor !== undefined) {
    if (!input.budget_minor || input.budget_minor <= 0) return 'Укажи бюджет больше нуля';
  }
  if (input.draw_at && input.exchange_at && Date.parse(input.exchange_at) < Date.parse(input.draw_at))
    return 'Дата вручения не может быть раньше жеребьёвки';
  return null;
}

export const groupsHandlers = [
  http.get(`${API}/groups`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const groups = db()
      .groups.filter((group) => group.member_ids.includes(me.id))
      .map((group) => groupDto(group, me))
      .sort((a, b) => Date.parse(a.exchange_at) - Date.parse(b.exchange_at));
    return HttpResponse.json({ groups });
  }),

  http.post(`${API}/groups`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const body = (await request.json()) as GroupInput;
    const error = validate(body);
    if (error) return fail(400, error, 'validation');
    const group = {
      id: uid(),
      name: body.name!.trim(),
      budget_minor: body.budget_minor!,
      currency: body.currency ?? 'KZT',
      draw_at: body.draw_at!,
      exchange_at: body.exchange_at!,
      timezone: 'Asia/Almaty',
      organizer_id: me.id,
      invite_code: inviteCode(),
      member_ids: [me.id],
      exclusions: [],
      assignments: null,
      gifts: {},
      conversations: [],
    };
    db().groups.push(group);
    save();
    return HttpResponse.json({ group: groupDto(group, me) }, { status: 201 });
  }),

  http.get(`${API}/groups/:groupId`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    return HttpResponse.json({ group: groupDto(guard.group, guard.me) });
  }),

  http.patch(`${API}/groups/:groupId`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (group.organizer_id !== me.id) return fail(403, 'Менять группу может только организатор', 'forbidden');
    const body = (await request.json()) as GroupInput;
    const error = validate(
      { ...body, draw_at: body.draw_at ?? group.draw_at, exchange_at: body.exchange_at ?? group.exchange_at },
      true,
    );
    if (error) return fail(400, error, 'validation');
    if (group.assignments && (body.draw_at || body.budget_minor || body.currency))
      return fail(409, 'После жеребьёвки нельзя менять бюджет и дату жеребьёвки', 'conflict');
    Object.assign(group, {
      ...(body.name !== undefined && { name: body.name.trim() }),
      ...(body.budget_minor !== undefined && { budget_minor: body.budget_minor }),
      ...(body.currency !== undefined && { currency: body.currency }),
      ...(body.draw_at !== undefined && { draw_at: body.draw_at }),
      ...(body.exchange_at !== undefined && { exchange_at: body.exchange_at }),
    });
    save();
    return HttpResponse.json({ group: groupDto(group, me) });
  }),

  http.delete(`${API}/groups/:groupId`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    if (guard.group.organizer_id !== guard.me.id)
      return fail(403, 'Удалить группу может только организатор', 'forbidden');
    db().groups = db().groups.filter((group) => group.id !== guard.group.id);
    save();
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/invitations/:code`, async ({ request, params }) => {
    await latency();
    const me = viewer(request);
    const code = String(params.code).replace(/-/g, '').toUpperCase();
    const group = db().groups.find((item) => item.invite_code === code);
    if (!group) return fail(404, 'Такого кода нет. Проверь буквы или попроси ссылку ещё раз.', 'not_found');
    return HttpResponse.json({
      invitation: {
        group_id: group.id,
        group_name: group.name,
        organizer_name: userName(group.organizer_id),
        budget_minor: group.budget_minor,
        currency: group.currency,
        draw_at: group.draw_at,
        exchange_at: group.exchange_at,
        member_count: group.member_ids.length,
        joinable: !group.assignments,
        already_member: Boolean(me && group.member_ids.includes(me.id)),
      },
    });
  }),

  http.post(`${API}/groups/join`, async ({ request }) => {
    await latency();
    const me = viewer(request);
    if (!me) return fail(401, 'Нужно войти');
    const { code } = (await request.json()) as { code: string };
    const group = db().groups.find((item) => item.invite_code === code.replace(/-/g, '').toUpperCase());
    if (!group) return fail(404, 'Такого кода нет. Проверь буквы или попроси ссылку ещё раз.', 'not_found');
    if (!group.member_ids.includes(me.id)) {
      if (group.assignments)
        return fail(409, 'Жеребьёвка в этой группе уже прошла, вступить нельзя.', 'conflict');
      group.member_ids.push(me.id);
      save();
    }
    return HttpResponse.json({ group: groupDto(group, me) });
  }),

  http.get(`${API}/groups/:groupId/members`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    const members = group.member_ids.map((id) => {
      const user = db().users.find((item) => item.id === id);
      return {
        user_id: id,
        display_name: user?.full_name ?? 'Удалённый участник',
        avatar_ornament: user?.avatar_ornament ?? null,
        avatar_url: user?.avatar_url ?? null,
        role: id === group.organizer_id ? 'organizer' : 'member',
        wishlist_filled: isFilled(group.id, id),
        is_me: id === me.id,
      };
    });
    return HttpResponse.json({ members });
  }),

  http.post(`${API}/groups/:groupId/members/:userId/nudge`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    if (guard.group.organizer_id !== guard.me.id)
      return fail(403, 'Напоминать может только организатор', 'forbidden');
    return new HttpResponse(null, { status: 204 });
  }),

  /** Только организатор, только счётчики, без имён пар (ТЗ, п. 7) */
  http.get(`${API}/groups/:groupId/progress`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (group.organizer_id !== me.id) return fail(403, 'Прогресс видит только организатор', 'forbidden');
    const statuses = Object.values(group.gifts);
    const hour = new Date();
    hour.setMinutes(0, 0, 0);
    return HttpResponse.json({
      progress: {
        total: group.assignments ? Object.keys(group.assignments).length : group.member_ids.length,
        purchased: statuses.filter((status) => status !== 'pending').length,
        received: statuses.filter((status) => status === 'received').length,
        updated_at: hour.toISOString(),
      },
    });
  }),

  http.get(`${API}/groups/:groupId/exclusions`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    if (guard.group.organizer_id !== guard.me.id)
      return fail(403, 'Исключения настраивает организатор', 'forbidden');
    return HttpResponse.json({ exclusions: guard.group.exclusions });
  }),

  http.put(`${API}/groups/:groupId/exclusions`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (group.organizer_id !== me.id) return fail(403, 'Исключения настраивает организатор', 'forbidden');
    if (group.assignments) return fail(409, 'Жеребьёвка уже прошла', 'conflict');
    const body = (await request.json()) as { exclusions: { user_ids: string[] }[] };
    group.exclusions = body.exclusions
      .map((item) => ({
        id: uid(),
        user_ids: [...new Set(item.user_ids)].filter((id) => group.member_ids.includes(id)),
      }))
      .filter((item) => item.user_ids.length >= 2);
    save();
    return HttpResponse.json({ exclusions: group.exclusions });
  }),

  // Для отладки: фаза в ответах считается на лету
  http.get(`${API}/__mock/phase/:groupId`, ({ params }) => {
    const group = db().groups.find((item) => item.id === params.groupId);
    return HttpResponse.json({ phase: group ? phase(group) : null });
  }),
];
