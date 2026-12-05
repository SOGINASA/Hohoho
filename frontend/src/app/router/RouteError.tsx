import { useTranslation } from '@/shared/lib/i18n';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { paths } from '@/shared/routes';
import { buttonClass } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export function RouteError() {
  const t = useTranslation();
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (!notFound) console.error(error);
  return (
    <main className="mx-auto max-w-2xl p-6">
      <EmptyState
        illustration={notFound ? 'notFound' : 'offline'}
        title={notFound ? t('Тут ничего нет') : t('Экран сломался')}
        action={
          <Link to={paths.groups} className={buttonClass('secondary')}>
            {t('К группам')}
          </Link>
        }
      >
        {notFound
          ? t('Даже снеговик куда-то ушёл.')
          : t('Обнови страницу. Если не поможет — вернись к группам и попробуй снова.')}
      </EmptyState>
    </main>
  );
}
