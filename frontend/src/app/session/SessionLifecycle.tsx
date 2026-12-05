import { useTranslation } from '@/shared/lib/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { useSessionQuery } from '@/entities/session';
import { authEvents } from '@/shared/api';
import { useViewerStore } from '@/shared/auth';
import { toast } from '@/shared/ui/toast';
import { resetClientSession } from './reset-client-session';

/** Держит viewerId в синхроне с сессией и реагирует на выход/истечение. Маршрутизацию делает RequireSession. */
export function SessionLifecycle({ children }: { children: ReactNode }) {
  const t = useTranslation();
  const queryClient = useQueryClient();
  const session = useSessionQuery();
  const setViewerId = useViewerStore((state) => state.setViewerId);
  const userId = session.data?.user.id ?? null;

  useEffect(() => {
    if (session.isSuccess) setViewerId(userId);
  }, [session.isSuccess, userId, setViewerId]);

  useEffect(() => {
    const offExpired = authEvents.onSessionExpired(() => {
      void resetClientSession(queryClient);
      toast(t('Сессия закончилась, войди ещё раз'));
    });
    const offSignedOut = authEvents.onSignedOut(() => void resetClientSession(queryClient));
    return () => {
      offExpired();
      offSignedOut();
    };
  }, [queryClient, t]);

  return children;
}
