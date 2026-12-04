import { http } from '@/shared/api';

export const removeWishlistItem = (groupId: string, itemId: string) =>
  http<void>(`/groups/${groupId}/wishlist/items/${itemId}`, { method: 'DELETE' });
