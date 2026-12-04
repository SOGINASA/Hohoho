import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { paths } from '@/shared/routes';
import { buttonClass } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (!notFound) console.error(error);
  return (
    <main className="mx-auto max-w-2xl p-6">
      <EmptyState
        illustration={notFound ? 'notFound' : 'offline'}
        title={notFound ? 'Тут ничего нет' : 'Экран сломался'}
        action={
          <Link to={paths.groups} className={buttonClass('secondary')}>
            К группам
          </Link>
        }
      >
        {notFound
          ? 'Даже снеговик куда-то ушёл.'
          : 'Обнови страницу. Если не поможет — вернись к группам и попробуй снова.'}
      </EmptyState>
    </main>
  );
}
