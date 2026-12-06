import { t as translate } from '@/shared/lib/i18n';
/**
 * У участника две переписки в группе:
 *  - giver: «Я дарю → Айгерим», я — Санта, вижу имя получателя;
 *  - recipient: «Мне дарит → варежка», имя Санты не приходит никогда.
 * Идентификаторы бесследные: по conversationId нельзя восстановить, кто кому дарит.
 */
export type ConversationRole = 'giver' | 'recipient';

export interface ConversationDto {
  id: string;
  my_role: ConversationRole;
  /** Для giver — имя получателя, для recipient — null */
  counterpart_name: string | null;
  mitten: number;
  unread_count: number;
  last_message_at: string | null;
}

export interface Conversation {
  id: string;
  myRole: ConversationRole;
  counterpartName: string | null;
  mitten: number;
  unreadCount: number;
  lastMessageAt: string | null;
}

export const mapConversation = (dto: ConversationDto): Conversation => ({
  id: dto.id,
  myRole: dto.my_role,
  counterpartName: dto.counterpart_name,
  mitten: dto.mitten,
  unreadCount: dto.unread_count,
  lastMessageAt: dto.last_message_at,
});

export const conversationTitle = (conversation: Conversation) =>
  conversation.myRole === 'giver'
    ? translate('Я дарю → {0}', conversation.counterpartName ?? translate('получателю'))
    : translate('Мне дарит Тайный Санта');
