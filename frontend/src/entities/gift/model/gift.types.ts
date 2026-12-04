export type GiftStatus = 'pending' | 'purchased' | 'received';

/** outgoing — подарок, который дарю я; incoming — подарок мне */
export interface GiftStatusesDto {
  outgoing: GiftStatus;
  incoming: GiftStatus;
}

export type GiftStatuses = GiftStatusesDto;

export const giftStatusLabel: Record<'outgoing' | 'incoming', Record<GiftStatus, string>> = {
  outgoing: { pending: 'Ещё ищу', purchased: 'Куплено', received: 'Получили' },
  incoming: { pending: 'Санта ещё выбирает', purchased: 'Санта уже купил', received: 'Получено' },
};
