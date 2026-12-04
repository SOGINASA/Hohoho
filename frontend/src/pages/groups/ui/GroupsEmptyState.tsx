import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export function GroupsEmptyState() {
  return (
    <EmptyState
      illustration="emptyGroups"
      title="Пока ни одной группы"
      action={
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={paths.newGroup}>Создать группу</ButtonLink>
          <ButtonLink to={paths.join()} variant="secondary">
            У меня код
          </ButtonLink>
        </div>
      }
    >
      Создай свою или вставь код, который прислали.
    </EmptyState>
  );
}
