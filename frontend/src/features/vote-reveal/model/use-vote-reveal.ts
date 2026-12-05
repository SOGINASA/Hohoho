import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapRevealState, type Group } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { voteReveal } from '../api/vote-reveal';

/** Голос сразу виден в группе: подменяем reveal в кэше, при ошибке возвращаем как было */
export function useVoteReveal(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  const key = groupKeys.detail(viewerId, groupId);
  return useMutation({
    mutationFn: (vote: boolean) => voteReveal(groupId, vote),
    onMutate: async (vote) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Group>(key);
      if (previous && previous.reveal.myVote !== vote) {
        queryClient.setQueryData<Group>(key, {
          ...previous,
          reveal: { ...previous.reveal, myVote: vote, votes: previous.reveal.votes + (vote ? 1 : -1) },
        });
      }
      return { previous };
    },
    onError: (_error, _vote, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (response) => {
      queryClient.setQueryData<Group>(key, (group) =>
        group ? { ...group, reveal: mapRevealState(response.reveal) } : group,
      );
    },
  });
}
