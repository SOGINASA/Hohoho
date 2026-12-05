import { useTranslation } from '@/shared/lib/i18n';
import { Outlet } from 'react-router';
import { useGroupsQuery } from '@/entities/group';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { ErrorState } from '@/shared/ui/error-state';
import { Icon } from '@/shared/ui/icon';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { GroupsEmptyState } from './GroupsEmptyState';
import { GroupsList } from './GroupsList';
import { NotificationCenter } from './NotificationCenter';

export function GroupsPage() {
  const t = useTranslation();
  const groups = useGroupsQuery();
  useDocumentTitle([t('Мои группы')]);

  return (
    <PageContainer>
      <PageHeader
        title={t('Мои группы')}
        action={
          <div className="flex items-center gap-2">
            {groups.data?.length ? (
              <>
                <ButtonLink to={paths.newGroup} size="sm">
                  <Icon name="plus" size={18} /> {t('Создать')}
                </ButtonLink>
                <ButtonLink to={paths.join()} size="sm" variant="secondary">
                  {t('У меня код')}
                </ButtonLink>
              </>
            ) : null}
            <NotificationCenter />
          </div>
        }
      />
      {groups.isPending && <SkeletonList rows={3} />}
      {groups.isError && <ErrorState error={groups.error} onRetry={() => void groups.refetch()} />}
      {groups.data && (groups.data.length ? <GroupsList groups={groups.data} /> : <GroupsEmptyState />)}
      <Outlet />
    </PageContainer>
  );
}
