import type { GiftStatusesDto } from '@/entities/gift';
import { http } from '@/shared/api';

/** «Куплено» — про исходящий подарок: отмечает даритель */
export const markGiftPurchased = (groupId: string) =>
  http<{ gifts: GiftStatusesDto }>(`/groups/${groupId}/gifts/outgoing/purchased`, { method: 'POST' });
