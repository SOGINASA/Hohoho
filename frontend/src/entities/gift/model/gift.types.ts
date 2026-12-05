export type GiftStatus = 'pending' | 'purchased' | 'received';

/** outgoing — подарок, который дарю я; incoming — подарок мне */
export interface ThanksDto {
  text: string;
  photo_url: string | null;
  sent_at: string;
}

export interface Thanks {
  text: string;
  photoUrl: string | null;
  sentAt: string;
}

export const mapThanks = (dto: ThanksDto | null | undefined): Thanks | null =>
  dto ? { text: dto.text, photoUrl: dto.photo_url, sentAt: dto.sent_at } : null;

export interface GiftStatusesDto {
  outgoing: GiftStatus;
  incoming: GiftStatus;
  /** Спасибо от моего получателя (видит Санта) */
  thanks_received?: ThanksDto | null;
  /** Моё спасибо своему Санте */
  thanks_sent?: ThanksDto | null;
}

export interface GiftStatuses {
  outgoing: GiftStatus;
  incoming: GiftStatus;
  thanksReceived: Thanks | null;
  thanksSent: Thanks | null;
}

export const mapGiftStatuses = (dto: GiftStatusesDto): GiftStatuses => ({
  outgoing: dto.outgoing,
  incoming: dto.incoming,
  thanksReceived: mapThanks(dto.thanks_received),
  thanksSent: mapThanks(dto.thanks_sent),
});

export const giftStatusLabel: Record<'outgoing' | 'incoming', Record<GiftStatus, string>> = {
  outgoing: { pending: 'Ещё ищу', purchased: 'Куплено', received: 'Получили' },
  incoming: { pending: 'Санта ещё выбирает', purchased: 'Санта уже купил', received: 'Получено' },
};
