import { useMutation, useQueryClient } from '@tanstack/react-query';
import { giftKeys, mapGiftStatuses } from '@/entities/gift';
import { groupKeys } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { haptics } from '@/shared/lib/haptics';
import { markGiftPurchased } from '../api/mark-gift-purchased';

export function useMarkGiftPurchased(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: () => markGiftPurchased(groupId),
    onSuccess: (response) => {
      haptics.success();
      queryClient.setQueryData(giftKeys.mine(viewerId, groupId), mapGiftStatuses(response.gifts));
      void queryClient.invalidateQueries({ queryKey: groupKeys.progress(viewerId, groupId) });
    },
    onError: () => haptics.error(),
  });
}
