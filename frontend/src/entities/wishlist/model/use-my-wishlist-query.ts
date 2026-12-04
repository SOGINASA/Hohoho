import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getMyWishlist } from '../api/get-my-wishlist';
import { wishlistKeys } from './wishlist.keys';

export function useMyWishlistQuery(groupId: string) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: wishlistKeys.mine(viewerId, groupId),
    queryFn: ({ signal }) => getMyWishlist(groupId, signal),
    enabled: Boolean(viewerId && groupId),
  });
}
