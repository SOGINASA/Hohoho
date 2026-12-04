import { http } from '@/shared/api';

/** Напомнить заполнить вишлист. Сообщение уходит без имени организатора (раздел 7, п. 11). */
export const nudgeMember = (groupId: string, userId: string) =>
  http<void>(`/groups/${groupId}/members/${userId}/nudge`, { method: 'POST' });
