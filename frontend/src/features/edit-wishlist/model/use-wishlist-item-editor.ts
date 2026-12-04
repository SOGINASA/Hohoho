import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupKeys } from '@/entities/group';
import { wishlistKeys } from '@/entities/wishlist';
import { useViewerId } from '@/shared/auth';
import { validatePublicUrl } from '@/shared/lib/url';
import { addWishlistItem, type WishlistItemInput } from '../api/add-wishlist-item';
import { removeWishlistItem } from '../api/remove-wishlist-item';
import { updateWishlistItem } from '../api/update-wishlist-item';

export function validateItem(input: WishlistItemInput): Partial<Record<keyof WishlistItemInput, string>> {
  const errors: Partial<Record<keyof WishlistItemInput, string>> = {};
  if (!input.title.trim()) errors.title = 'Напиши, что хочешь — хотя бы пару слов';
  if (input.url.trim()) {
    const url = validatePublicUrl(input.url);
    if (!url.ok) errors.url = url.reason;
  }
  return errors;
}

/** После любой правки вишлиста обновляем его и отметку «заполнен» в группе и у участников */
function useInvalidate(groupId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  return () => {
    void queryClient.invalidateQueries({ queryKey: wishlistKeys.mine(viewerId, groupId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.detail(viewerId, groupId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.members(viewerId, groupId) });
  };
}

export function useWishlistItemEditor(groupId: string) {
  const invalidate = useInvalidate(groupId);
  const add = useMutation({
    mutationFn: (input: WishlistItemInput) => addWishlistItem(groupId, input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ itemId, input }: { itemId: string; input: WishlistItemInput }) =>
      updateWishlistItem(groupId, itemId, input),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (itemId: string) => removeWishlistItem(groupId, itemId),
    onSuccess: invalidate,
  });
  return { add, update, remove };
}
