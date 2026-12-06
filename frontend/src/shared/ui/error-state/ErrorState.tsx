import { useTranslation } from '@/shared/lib/i18n';
import { getErrorMessage, isApiError } from '../../api';
import { Button } from '../button';
import { EmptyState } from '../empty-state';

interface Props {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}

export function ErrorState({ error, onRetry, title }: Props) {
  const t = useTranslation();
  const offline = isApiError(error) && error.code === 'network';
  return (
    <EmptyState
      illustration={offline ? 'offline' : undefined}
      title={title ?? (offline ? t('Связь пропала') : t('Не получилось загрузить'))}
      action={
        onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            {t('Попробовать ещё раз')}
          </Button>
        )
      }
    >
      {getErrorMessage(error)}
    </EmptyState>
  );
}
