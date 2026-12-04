import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapExclusion } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { updateDrawExclusions } from '../api/update-draw-exclusions';

export function useDrawExclusions(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: (exclusions: string[][]) => updateDrawExclusions(groupId, exclusions),
    onSuccess: (response) =>
      queryClient.setQueryData(
        groupKeys.exclusions(viewerId, groupId),
        response.exclusions.map(mapExclusion),
      ),
  });
}
