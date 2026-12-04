import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getMyProfile } from '../api/get-my-profile';
import { userKeys } from './user.keys';

export function useMyProfileQuery() {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: userKeys.profile(viewerId),
    queryFn: ({ signal }) => getMyProfile(signal),
    enabled: Boolean(viewerId),
  });
}
