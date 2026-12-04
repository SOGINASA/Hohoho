import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getRecipientWishlist } from '../api/get-recipient-wishlist';
import { wishlistKeys } from './wishlist.keys';

export function useRecipientWishlistQuery(groupId: string, enabled = true) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: wishlistKeys.recipient(viewerId, groupId),
    queryFn: ({ signal }) => getRecipientWishlist(groupId, signal),
    enabled: Boolean(viewerId && groupId && enabled),
  });
}
