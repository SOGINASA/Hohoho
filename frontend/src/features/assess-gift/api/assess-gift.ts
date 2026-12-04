import type { GiftAssessmentDto } from '@/entities/gift-assessment';
import { http } from '@/shared/api';
import type { GiftInput } from '../model/gift-input.types';

/** Получателя и его вишлист сервер определяет сам по сессии: клиент не передаёт recipientId */
export function assessGift(groupId: string, input: GiftInput) {
  const path = `/groups/${groupId}/gift-assessment`;
  if (input.kind === 'photo') {
    const body = new FormData();
    body.append('kind', 'photo');
    if (input.file) body.append('file', input.file);
    return http<{ assessment: GiftAssessmentDto }>(path, { method: 'POST', body });
  }
  const value = input.kind === 'link' ? input.url.trim() : input.text.trim();
  return http<{ assessment: GiftAssessmentDto }>(path, { method: 'POST', body: { kind: input.kind, value } });
}
