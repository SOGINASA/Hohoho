import { http } from '@/shared/api';
import { mapMessage, type MessageDto, type MessagesPage } from '../model/message.types';

/** Последние сообщения; курсорная пагинация назад по `before` */
export async function getMessages(
  conversationId: string,
  signal?: AbortSignal,
  before?: string,
): Promise<MessagesPage> {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  const response = await http<{ messages: MessageDto[]; next_cursor: string | null }>(
    `/conversations/${conversationId}/messages${query}`,
    { signal },
  );
  return { messages: response.messages.map(mapMessage), nextCursor: response.next_cursor };
}

export async function markConversationRead(conversationId: string) {
  await http(`/conversations/${conversationId}/read`, { method: 'POST' });
}
