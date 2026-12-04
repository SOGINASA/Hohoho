import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapGroup } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { joinGroup } from '../api/join-group';

export function useJoinGroup() {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: joinGroup,
    onSuccess: (response) => {
      const group = mapGroup(response.group);
      queryClient.setQueryData(groupKeys.detail(viewerId, group.id), group);
      void queryClient.invalidateQueries({ queryKey: groupKeys.all(viewerId) });
    },
  });
}
