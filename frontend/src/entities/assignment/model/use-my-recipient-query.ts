import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getMyRecipient } from '../api/get-my-recipient';
import { assignmentKeys } from './assignment.keys';

export function useMyRecipientQuery(groupId: string) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: assignmentKeys.myRecipient(viewerId, groupId),
    queryFn: ({ signal }) => getMyRecipient(groupId, signal),
    enabled: Boolean(viewerId && groupId),
  });
}
