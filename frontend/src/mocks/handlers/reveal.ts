import { http, HttpResponse } from 'msw';
import { db, save, type DbGroup } from '../db';
import { API, fail, guardGroup, latency, revealAvailable, revealDto, userName } from './utils';

const giverOf = (group: DbGroup, recipientId: string) =>
  Object.entries(group.assignments ?? {}).find(([, recipient]) => recipient === recipientId)?.[0];

async function fileToDataUrl(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return `data:${file.type || 'image/jpeg'};base64,${btoa(binary)}`;
}

export const revealHandlers = [
  /** Голос «хочу узнать, кто кому дарил». Можно передумать. */
  http.put(`${API}/groups/:groupId/reveal/vote`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (!group.assignments) return fail(409, 'Жеребьёвки ещё не было', 'conflict');
    if (group.revealed) return fail(409, 'Пары уже раскрыты', 'conflict');
    const { vote } = (await request.json()) as { vote?: boolean };
    const votes = new Set(group.reveal_votes ?? []);
    if (vote) votes.add(me.id);
    else votes.delete(me.id);
    group.reveal_votes = [...votes];
    save();
    return HttpResponse.json({ reveal: revealDto(group, me.id) });
  }),

  /** Раскрыть пары: только организатор и не раньше дня вручения. Отменить нельзя. */
  http.post(`${API}/groups/:groupId/reveal`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    if (group.organizer_id !== me.id) return fail(403, 'Раскрыть пары может только организатор', 'forbidden');
    if (!group.assignments) return fail(409, 'Жеребьёвки ещё не было', 'conflict');
    if (!revealAvailable(group))
      return fail(409, 'Раскрыть пары можно в день вручения, не раньше', 'too_early');
    group.revealed = true;
    save();
    return HttpResponse.json({ reveal: revealDto(group, me.id) });
  }),

  /** Все пары. До раскрытия закрыто для всех, включая организатора. */
  http.get(`${API}/groups/:groupId/reveal`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group } = guard;
    if (!group.revealed || !group.assignments)
      return fail(403, 'Пары пока секрет. Их откроют в день вручения.', 'not_revealed');
    const person = (id: string) => {
      const user = db().users.find((item) => item.id === id);
      return {
        user_id: id,
        display_name: userName(id),
        avatar_ornament: user?.avatar_ornament ?? null,
        avatar_url: user?.avatar_url ?? null,
      };
    };
    const pairs = Object.entries(group.assignments).map(([giver, recipient]) => ({
      giver: person(giver),
      recipient: person(recipient),
      gift_status: group.gifts[giver] ?? 'pending',
      thanks: group.thanks?.[recipient] ?? null,
    }));
    return HttpResponse.json({ pairs });
  }),

  /** Спасибо Санте: пишет получатель, после того как отметил «получено». Фото по желанию. */
  http.post(`${API}/groups/:groupId/thanks`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    const giver = giverOf(group, me.id);
    if (!giver) return fail(409, 'Жеребьёвки ещё не было', 'conflict');
    if (group.gifts[giver] !== 'received')
      return fail(409, 'Сначала отметь, что подарок получен', 'conflict');
    const form = await request.formData();
    const text = String(form.get('text') ?? '').trim();
    if (!text || text.length > 1000)
      return fail(400, 'Напиши пару слов, до 1000 символов', 'validation', { text: 'От 1 до 1000 символов' });
    const photo = form.get('photo');
    const photo_url =
      photo instanceof File && photo.size > 0
        ? photo.size > 2_000_000
          ? null
          : await fileToDataUrl(photo)
        : null;
    group.thanks = {
      ...group.thanks,
      [me.id]: { text, photo_url, sent_at: new Date().toISOString() },
    };
    save();
    return HttpResponse.json({ thanks: group.thanks[me.id] }, { status: 201 });
  }),
];
