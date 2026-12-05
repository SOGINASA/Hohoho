import { t as translate } from '@/shared/lib/i18n';
import { useQuery } from '@tanstack/react-query';
import { getSession } from '../api/get-session';
import { sessionKeys } from './session.keys';

export function useSessionQuery() {
  return useQuery({
    queryKey: sessionKeys.all,
    queryFn: ({ signal }) => getSession(signal),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** Текущий пользователь. Использовать только под RequireSession, где сессия гарантирована. */
export function useCurrentUser() {
  const { data } = useSessionQuery();
  if (!data) throw new Error(translate('useCurrentUser вызван без сессии'));
  return data.user;
}
