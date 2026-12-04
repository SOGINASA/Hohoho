import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getMessages } from '../api/get-messages';
import { conversationKeys } from './conversation.keys';

/** Пока переписка открыта, новые сообщения читаем каждые 4 с (architecture.md, раздел 10) */
export function useMessagesQuery(groupId: string, conversationId: string | undefined) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: conversationKeys.messages(viewerId, groupId, conversationId ?? ''),
    queryFn: ({ signal }) => getMessages(conversationId!, signal),
    enabled: Boolean(viewerId && conversationId),
    refetchInterval: 4_000,
    refetchIntervalInBackground: false,
  });
}
