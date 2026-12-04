import type { GiftStatusesDto } from '@/entities/gift';
import { http } from '@/shared/api';

/** «Получено» — про входящий подарок: отмечает получатель */
export const markGiftReceived = (groupId: string) =>
  http<{ gifts: GiftStatusesDto }>(`/groups/${groupId}/gifts/incoming/received`, { method: 'POST' });
