import { useTranslation } from '@/shared/lib/i18n';
import { Outlet, useParams } from 'react-router';
import { useMyConversationsQuery } from '@/entities/conversation';
import { useGroupQuery, useGroupsQuery } from '@/entities/group';
import { paths } from '@/shared/routes';
import { ErrorState } from '@/shared/ui/error-state';
import { PageChromeContext, PageContainer } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { AppHeader } from './AppHeader';
import { MobileNavigation, type NavItem } from './MobileNavigation';
import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/classnames';
import { Icon } from '@/shared/ui/icon';

/** Каркас группы: шапка с названием, вкладки (сверху на десктопе, снизу на телефоне) */
export function GroupLayout() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const group = useGroupQuery(groupId);
  const drawn = group.data ? group.data.phase !== 'gathering' : false;
  const conversations = useMyConversationsQuery(groupId, drawn);
  const unread = conversations.data?.reduce((sum, item) => sum + item.unreadCount, 0) ?? 0;
  // Пока группа грузится, название берём из уже загруженного списка — шапка не прыгает
  const groups = useGroupsQuery();
  const title = group.data?.name ?? groups.data?.find((item) => item.id === groupId)?.name;

  if (group.isError) {
    return (
      <>
        <AppHeader back={paths.groups} />
        <PageContainer>
          <ErrorState error={group.error} onRetry={() => void group.refetch()} />
        </PageContainer>
      </>
    );
  }

  const tabs: NavItem[] = [
    { to: paths.group(groupId), label: t('Обзор'), icon: 'hat', end: true },
    { to: paths.recipient(groupId), label: t('Получатель'), icon: 'envelope' },
    { to: paths.wishlist(groupId), label: t('Вишлист'), icon: 'list' },
    { to: paths.chat(groupId), label: t('Чат'), icon: 'chat', badge: unread },
  ];

  return (
    <>
      <AppHeader back={paths.groups} title={title} />
      <nav aria-label={t('Разделы группы')} className="hidden border-b border-line lg:block">
        <ul className="mx-auto flex max-w-3xl gap-1 px-8 pt-6">
          {tabs.map((tab) => (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  cn(
                    'relative -mb-px flex min-h-11 items-center gap-2 border-b-2 px-3 transition-colors',
                    isActive
                      ? 'border-accent font-medium text-accent'
                      : 'border-transparent text-muted hover:text-text',
                  )
                }
              >
                <Icon name={tab.icon} size={20} />
                {tab.label}
                {tab.badge ? (
                  <span className="rounded-full bg-accent-fill px-1.5 text-xs leading-5 text-on-accent tabular">
                    {tab.badge}
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <PageChromeContext.Provider value={{ hasNavBar: true }}>
        {/* Шапка и вкладки уже на месте, грузится только содержимое */}
        {group.isPending ? (
          <PageContainer>
            <SkeletonList rows={4} />
          </PageContainer>
        ) : (
          <Outlet />
        )}
      </PageChromeContext.Provider>
      <MobileNavigation items={tabs} label={t('Разделы группы')} />
    </>
  );
}
