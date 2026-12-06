import { useTranslation } from '@/shared/lib/i18n';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export function GroupsEmptyState() {
  const t = useTranslation();
  return (
    <EmptyState
      illustration="emptyGroups"
      title={t('Пока ни одной группы')}
      action={
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={paths.newGroup}>{t('Создать группу')}</ButtonLink>
          <ButtonLink to={paths.join()} variant="secondary">
            {t('У меня код')}
          </ButtonLink>
        </div>
      }
    >
      {t('Создай свою или вставь код, который прислали.')}
    </EmptyState>
  );
}
