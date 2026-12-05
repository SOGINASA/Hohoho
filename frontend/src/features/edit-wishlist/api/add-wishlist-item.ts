import type { WishlistItemDto } from '@/entities/wishlist';
import { http } from '@/shared/api';
import type { Money } from '@/shared/lib/money';

export interface WishlistItemInput {
  title: string;
  comment: string;
  url: string;
  /** Подтянуты из превью ссылки; без ссылки не отправляются */
  imageUrl?: string | null;
  price?: Money | null;
}

export const toItemBody = (input: WishlistItemInput) => {
  const url = input.url.trim() || null;
  return {
    title: input.title.trim(),
    comment: input.comment.trim(),
    url,
    image_url: url ? (input.imageUrl ?? null) : null,
    price_minor: url ? (input.price?.amountMinor ?? null) : null,
    currency: url ? (input.price?.currency ?? null) : null,
  };
};

export const addWishlistItem = (groupId: string, input: WishlistItemInput) =>
  http<{ item: WishlistItemDto }>(`/groups/${groupId}/wishlist/items`, {
    method: 'POST',
    body: toItemBody(input),
  });
