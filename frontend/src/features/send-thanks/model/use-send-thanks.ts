import { useMutation, useQueryClient } from '@tanstack/react-query';
import { giftKeys, mapThanks, type GiftStatuses } from '@/entities/gift';
import { revealKeys } from '@/entities/reveal';
import { useViewerId } from '@/shared/auth';
import { haptics } from '@/shared/lib/haptics';
import { sendThanks, type ThanksInput } from '../api/send-thanks';

export function useSendThanks(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: (input: ThanksInput) => sendThanks(groupId, input),
    onSuccess: (response) => {
      haptics.success();
      queryClient.setQueryData<GiftStatuses>(giftKeys.mine(viewerId, groupId), (gifts) =>
        gifts ? { ...gifts, thanksSent: mapThanks(response.thanks) } : gifts,
      );
      void queryClient.invalidateQueries({ queryKey: revealKeys.pairs(viewerId, groupId) });
    },
    onError: () => haptics.error(),
  });
}
