import { http } from '@/shared/api';
import { mapWishlist, type WishlistDto } from '../model/wishlist.types';

/** Вишлист только своего получателя: сервер сам определяет, кто это, по сессии */
export async function getRecipientWishlist(groupId: string, signal?: AbortSignal) {
  const response = await http<{ recipient: { wishlist: WishlistDto } }>(`/groups/${groupId}/recipient`, {
    signal,
  });
  return mapWishlist(response.recipient.wishlist);
}
