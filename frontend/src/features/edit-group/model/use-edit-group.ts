import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapGroup } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { deleteGroup, updateGroup, type UpdateGroupInput } from '../api/update-group';

export function useEditGroup(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: (input: UpdateGroupInput) => updateGroup(groupId, input),
    onSuccess: (response) => {
      queryClient.setQueryData(groupKeys.detail(viewerId, groupId), mapGroup(response.group));
      void queryClient.invalidateQueries({ queryKey: groupKeys.all(viewerId) });
    },
  });
}

export function useDeleteGroup(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: () => deleteGroup(groupId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: groupKeys.detail(viewerId, groupId) });
      void queryClient.invalidateQueries({ queryKey: groupKeys.all(viewerId) });
    },
  });
}
