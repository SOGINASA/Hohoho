import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getDrawExclusions } from '../api/get-draw-exclusions';
import { groupKeys } from './group.keys';

export function useDrawExclusionsQuery(groupId: string, enabled = true) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: groupKeys.exclusions(viewerId, groupId),
    queryFn: ({ signal }) => getDrawExclusions(groupId, signal),
    enabled: Boolean(viewerId && groupId && enabled),
  });
}
