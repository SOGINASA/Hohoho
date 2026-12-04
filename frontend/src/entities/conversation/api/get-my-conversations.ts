import { http } from '@/shared/api';
import { mapConversation, type ConversationDto } from '../model/conversation.types';

export async function getMyConversations(groupId: string, signal?: AbortSignal) {
  const response = await http<{ conversations: ConversationDto[] }>(`/groups/${groupId}/conversations`, {
    signal,
  });
  return response.conversations.map(mapConversation);
}
