import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getGroup, getInvitation } from '../api/get-group';
import { groupKeys } from './group.keys';

export function useGroupQuery(groupId: string) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: groupKeys.detail(viewerId, groupId),
    queryFn: ({ signal }) => getGroup(groupId, signal),
    enabled: Boolean(viewerId && groupId),
  });
}

export function useInvitationQuery(code: string | undefined) {
  return useQuery({
    queryKey: groupKeys.invitation(code ?? ''),
    queryFn: ({ signal }) => getInvitation(code!, signal),
    enabled: Boolean(code && code.replace(/-/g, '').length === 6),
  });
}
