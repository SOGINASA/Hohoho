import type { WishlistItemDto } from '@/entities/wishlist';
import { http } from '@/shared/api';

export interface WishlistItemInput {
  title: string;
  comment: string;
  url: string;
}

export const toItemBody = (input: WishlistItemInput) => ({
  title: input.title.trim(),
  comment: input.comment.trim(),
  url: input.url.trim() || null,
});

export const addWishlistItem = (groupId: string, input: WishlistItemInput) =>
  http<{ item: WishlistItemDto }>(`/groups/${groupId}/wishlist/items`, {
    method: 'POST',
    body: toItemBody(input),
  });
