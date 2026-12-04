import { http } from '@/shared/api';
import { mapWishlist, type WishlistDto } from '../model/wishlist.types';

export async function getMyWishlist(groupId: string, signal?: AbortSignal) {
  const response = await http<{ wishlist: WishlistDto }>(`/groups/${groupId}/wishlist`, { signal });
  return mapWishlist(response.wishlist);
}
