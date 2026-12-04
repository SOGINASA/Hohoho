import { http, HttpResponse } from 'msw';
import { db } from '../db';
import { API, fail, guardGroup, latency } from './utils';

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-zа-яёәғқңөұүһі0-9]+/i)
    .filter((word) => word.length > 3);

/** [ML] Заглушка оценки: пересечение слов с вишлистом получателя и запретами. Настоящая модель — на бэкенде. */
export const giftAssessmentHandlers = [
  http.post(`${API}/groups/:groupId/gift-assessment`, async ({ request, params }) => {
    await latency();
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const { group, me } = guard;
    const recipientId = group.assignments?.[me.id];
    if (!recipientId) return fail(409, 'Сначала дождись жеребьёвки', 'conflict');
    const body = (await request.json()) as { kind: 'link' | 'description'; value: string };
    const wishlist = db().wishlists[`${group.id}:${recipientId}`];
    const gift = new Set(words(body.value));
    const reasons: { kind: 'match' | 'conflict' | 'budget' | 'note'; text: string }[] = [];
    let score = 45;
    for (const item of wishlist?.items ?? []) {
      const hit = words(`${item.title} ${item.comment}`).find((word) => gift.has(word));
      if (hit) {
        score += 25;
        reasons.push({ kind: 'match', text: `Похоже на «${item.title}» из вишлиста` });
      }
    }
    for (const banned of (wishlist?.do_not_gift ?? '')
      .split(/[,\n;]+/)
      .map((part) => part.trim())
      .filter(Boolean)) {
      if (words(banned).some((word) => gift.has(word))) {
        score -= 40;
        reasons.push({ kind: 'conflict', text: `В списке «что не дарить» есть «${banned}»` });
      }
    }
    if (!reasons.length)
      reasons.push({ kind: 'note', text: 'Прямых совпадений с вишлистом нет. Можно спросить в чате.' });
    score = Math.max(0, Math.min(100, score));
    return HttpResponse.json({
      assessment: {
        score,
        verdict: score >= 65 ? 'good' : score >= 40 ? 'maybe' : 'risky',
        reasons,
        limitations: 'Оценка смотрит только на вишлист и запреты, вкус получателя она не знает.',
      },
    });
  }),
];
