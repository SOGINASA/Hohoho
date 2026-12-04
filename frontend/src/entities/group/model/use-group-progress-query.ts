import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getGroupProgress } from '../api/get-group-progress';
import { groupKeys } from './group.keys';

/** Сервер обновляет прогресс раз в час (раздел 7, п. 23) — чаще спрашивать нет смысла */
export function useGroupProgressQuery(groupId: string, enabled: boolean) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: groupKeys.progress(viewerId, groupId),
    queryFn: ({ signal }) => getGroupProgress(groupId, signal),
    enabled: Boolean(viewerId && groupId && enabled),
    staleTime: 5 * 60_000,
  });
}
