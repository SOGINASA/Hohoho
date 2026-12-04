import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapGroup } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { createGroup } from '../api/create-group';

export function useCreateGroup() {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: createGroup,
    onSuccess: (response) => {
      const group = mapGroup(response.group);
      queryClient.setQueryData(groupKeys.detail(viewerId, group.id), group);
      void queryClient.invalidateQueries({ queryKey: groupKeys.all(viewerId) });
      return group;
    },
  });
}
