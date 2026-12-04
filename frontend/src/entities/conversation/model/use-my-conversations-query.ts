import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getMyConversations } from '../api/get-my-conversations';
import { conversationKeys } from './conversation.keys';

export function useMyConversationsQuery(groupId: string, enabled = true) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: conversationKeys.list(viewerId, groupId),
    queryFn: ({ signal }) => getMyConversations(groupId, signal),
    enabled: Boolean(viewerId && groupId && enabled),
    refetchInterval: 20_000,
  });
}
