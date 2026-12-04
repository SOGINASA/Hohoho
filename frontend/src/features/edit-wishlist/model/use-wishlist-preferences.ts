import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys } from '@/entities/group';
import { mapWishlist, wishlistKeys } from '@/entities/wishlist';
import { useViewerId } from '@/shared/auth';
import { updateWishlistPreferences, type PreferencesInput } from '../api/update-wishlist-preferences';

export function useWishlistPreferences(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return useMutation({
    mutationFn: (input: PreferencesInput) => updateWishlistPreferences(groupId, input),
    onSuccess: (response) => {
      queryClient.setQueryData(wishlistKeys.mine(viewerId, groupId), mapWishlist(response.wishlist));
      void queryClient.invalidateQueries({ queryKey: groupKeys.detail(viewerId, groupId) });
    },
  });
}
