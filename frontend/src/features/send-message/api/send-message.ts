import type { MessageDto } from '@/entities/conversation';
import { http } from '@/shared/api';

/** client_id защищает от дублей при повторной отправке. Автора определяет сервер по сессии. */
export const sendMessage = (conversationId: string, text: string, clientId: string) =>
  http<{ message: MessageDto }>(`/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { text, client_id: clientId },
  });
