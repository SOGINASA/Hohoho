import { http } from '@/shared/api';
import { mapGiftStatuses, type GiftStatuses, type GiftStatusesDto } from '../model/gift.types';

export async function getMyGiftStatuses(groupId: string, signal?: AbortSignal): Promise<GiftStatuses> {
  const response = await http<{ gifts: GiftStatusesDto }>(`/groups/${groupId}/gifts`, { signal });
  return mapGiftStatuses(response.gifts);
}
