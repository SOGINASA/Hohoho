import { useTranslation } from '@/shared/lib/i18n';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useSessionQuery } from '@/entities/session';
import { paths } from '@/shared/routes';
import { ErrorState } from '@/shared/ui/error-state';
import { Spinner } from '@/shared/ui/spinner';

/** Помогает навигации; защиту данных обеспечивает бэкенд (architecture.md, раздел 9) */
export function RequireSession() {
  const t = useTranslation();
  const session = useSessionQuery();
  const location = useLocation();

  if (session.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center text-accent">
        <Spinner label={t('Загружаю')} />
      </div>
    );
  }
  if (session.isError) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <ErrorState error={session.error} onRetry={() => void session.refetch()} />
      </main>
    );
  }
  if (!session.data) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`${paths.signIn}?next=${encodeURIComponent(next)}`} replace />;
  }
  return <Outlet />;
}

/** Вход и регистрация: если уже вошёл — сразу в группы (или туда, куда шёл) */
export function RedirectIfSession() {
  const session = useSessionQuery();
  const location = useLocation();
  if (session.isPending) return null;
  if (session.data) {
    const next = new URLSearchParams(location.search).get('next');
    return (
      <Navigate to={next && next.startsWith('/') && !next.startsWith('//') ? next : paths.groups} replace />
    );
  }
  return <Outlet />;
}
