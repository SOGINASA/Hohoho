import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getReveal } from '../api/get-reveal';
import { revealKeys } from './reveal.keys';

export function useRevealQuery(groupId: string, enabled = true) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: revealKeys.pairs(viewerId, groupId),
    queryFn: ({ signal }) => getReveal(groupId, signal),
    enabled: Boolean(viewerId && groupId && enabled),
    staleTime: 60_000,
  });
}
