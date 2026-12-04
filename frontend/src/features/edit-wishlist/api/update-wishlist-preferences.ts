import type { Sizes, WishlistDto } from '@/entities/wishlist';
import { http } from '@/shared/api';

export interface PreferencesInput {
  doNotGift?: string;
  sizes?: Sizes;
}

export const updateWishlistPreferences = (groupId: string, input: PreferencesInput) =>
  http<{ wishlist: WishlistDto }>(`/groups/${groupId}/wishlist/preferences`, {
    method: 'PUT',
    body: {
      ...(input.doNotGift !== undefined && { do_not_gift: input.doNotGift }),
      ...(input.sizes && { sizes: input.sizes }),
    },
  });
