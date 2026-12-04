import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageContainer } from '@/shared/ui/page';

export function NotFoundPage() {
  useDocumentTitle(['Не найдено']);
  return (
    <PageContainer>
      <EmptyState
        illustration="notFound"
        title="Тут ничего нет"
        action={
          <ButtonLink to={paths.groups} variant="secondary">
            К группам
          </ButtonLink>
        }
      >
        Даже снеговик куда-то ушёл.
      </EmptyState>
    </PageContainer>
  );
}
