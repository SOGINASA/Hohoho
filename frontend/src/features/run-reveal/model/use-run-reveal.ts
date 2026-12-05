import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapRevealState, type Group } from '@/entities/group';
import { revealKeys } from '@/entities/reveal';
import { useViewerId } from '@/shared/auth';
import { haptics } from '@/shared/lib/haptics';
import { runReveal } from '../api/run-reveal';

export function useRunReveal(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: () => runReveal(groupId),
    onSuccess: (response) => {
      haptics.success();
      queryClient.setQueryData<Group>(groupKeys.detail(viewerId, groupId), (group) =>
        group ? { ...group, reveal: mapRevealState(response.reveal) } : group,
      );
      void queryClient.invalidateQueries({ queryKey: groupKeys.all(viewerId) });
      void queryClient.invalidateQueries({ queryKey: revealKeys.pairs(viewerId, groupId) });
    },
    onError: () => haptics.error(),
  });
}
