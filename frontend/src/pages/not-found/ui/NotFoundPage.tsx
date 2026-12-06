import { useTranslation } from '@/shared/lib/i18n';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageContainer } from '@/shared/ui/page';

export function NotFoundPage() {
  const t = useTranslation();
  useDocumentTitle([t('Не найдено')]);
  return (
    <PageContainer>
      <EmptyState
        illustration="notFound"
        title={t('Тут ничего нет')}
        action={
          <ButtonLink to={paths.groups} variant="secondary">
            {t('К группам')}
          </ButtonLink>
        }
      >
        {t('Даже снеговик куда-то ушёл.')}
      </EmptyState>
    </PageContainer>
  );
}
