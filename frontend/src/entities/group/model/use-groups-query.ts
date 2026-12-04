import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getGroups } from '../api/get-groups';
import { groupKeys } from './group.keys';

export function useGroupsQuery() {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: groupKeys.all(viewerId),
    queryFn: ({ signal }) => getGroups(signal),
    enabled: Boolean(viewerId),
  });
}
