import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getMyGiftStatuses } from '../api/get-my-gift-statuses';
import { giftKeys } from './gift.keys';

export function useMyGiftStatusesQuery(groupId: string, enabled = true) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: giftKeys.mine(viewerId, groupId),
    queryFn: ({ signal }) => getMyGiftStatuses(groupId, signal),
    enabled: Boolean(viewerId && groupId && enabled),
  });
}
