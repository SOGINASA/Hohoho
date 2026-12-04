import type { WishlistItemDto } from '@/entities/wishlist';
import { http } from '@/shared/api';
import { toItemBody, type WishlistItemInput } from './add-wishlist-item';

export const updateWishlistItem = (groupId: string, itemId: string, input: WishlistItemInput) =>
  http<{ item: WishlistItemDto }>(`/groups/${groupId}/wishlist/items/${itemId}`, {
    method: 'PATCH',
    body: toItemBody(input),
  });
