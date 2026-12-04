import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getGroupMembers } from '../api/get-group-members';
import { groupKeys } from './group.keys';

export function useGroupMembersQuery(groupId: string) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: groupKeys.members(viewerId, groupId),
    queryFn: ({ signal }) => getGroupMembers(groupId, signal),
    enabled: Boolean(viewerId && groupId),
  });
}
