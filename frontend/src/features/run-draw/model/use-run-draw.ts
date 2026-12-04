import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys, mapGroup } from '@/entities/group';
import { useViewerId } from '@/shared/auth';
import { haptics } from '@/shared/lib/haptics';
import { runDraw } from '../api/run-draw';

/** Успех показываем только после ответа сервера (architecture.md, раздел 8) */
export function useRunDraw(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: () => runDraw(groupId),
    onSuccess: (response) => {
      haptics.success();
      queryClient.setQueryData(groupKeys.detail(viewerId, groupId), mapGroup(response.group));
      // Получатель, переписки, статусы и список групп — всё теперь другое
      void queryClient.invalidateQueries({ queryKey: ['viewer', viewerId, 'groups'] });
    },
    onError: () => haptics.error(),
  });
}
