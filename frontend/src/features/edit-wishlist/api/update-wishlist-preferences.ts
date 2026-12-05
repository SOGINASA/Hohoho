import type { Sizes, WishlistDto } from '@/entities/wishlist';
import { http } from '@/shared/api';

export interface PreferencesInput {
  doNotGift?: string;
  interests?: string;
  sizes?: Sizes;
}

export const updateWishlistPreferences = (groupId: string, input: PreferencesInput) =>
  http<{ wishlist: WishlistDto }>(`/groups/${groupId}/wishlist/preferences`, {
    method: 'PUT',
    body: {
      ...(input.doNotGift !== undefined && { do_not_gift: input.doNotGift }),
      ...(input.interests !== undefined && { interests: input.interests }),
      ...(input.sizes && { sizes: input.sizes }),
    },
  });
