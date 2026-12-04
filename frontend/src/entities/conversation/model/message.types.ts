/** В сообщении нет автора: только «моё / не моё». senderId клиент не получает и не отправляет. */
export interface MessageDto {
  id: string;
  mine: boolean;
  text: string;
  sent_at: string;
  client_id?: string | null;
}

export type MessageStatus = 'sending' | 'sent' | 'failed';

export interface Message {
  id: string;
  mine: boolean;
  text: string;
  sentAt: string;
  clientId: string | null;
  status: MessageStatus;
}

export const mapMessage = (dto: MessageDto): Message => ({
  id: dto.id,
  mine: dto.mine,
  text: dto.text,
  sentAt: dto.sent_at,
  clientId: dto.client_id ?? null,
  status: 'sent',
});

export interface MessagesPage {
  messages: Message[];
  nextCursor: string | null;
}
