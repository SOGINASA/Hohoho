import { useTranslation } from '@/shared/lib/i18n';
import { Link, NavLink } from 'react-router';
import { useGroupsQuery } from '@/entities/group';
import { useSessionQuery } from '@/entities/session';
import { cn } from '@/shared/lib/classnames';
import { paths } from '@/shared/routes';
import { Avatar } from '@/shared/ui/avatar';
import { Icon } from '@/shared/ui/icon';
import { Logo } from '@/shared/ui/logo';
import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { ThemeToggle } from '@/shared/ui/theme-switcher';
import { Skeleton } from '@/shared/ui/skeleton';

/** Левая колонка на десктопе: группы, создание, вступление по коду, профиль */
export function DesktopNavigation() {
  const t = useTranslation();
  const groups = useGroupsQuery();
  const session = useSessionQuery();
  const user = session.data?.user;

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 transition-colors',
      isActive ? 'bg-raised font-medium text-heading shadow-paper' : 'text-text hover:bg-raised',
    );

  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-6 border-r border-line px-4 py-6 lg:flex">
      <Link to={paths.groups} className="px-3" aria-label={t('Hohoho — мои группы')}>
        <Logo size={34} />
      </Link>
      <nav aria-label={t('Группы')} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        <NavLink to={paths.groups} end className={linkClass}>
          <Icon name="hat" /> {t('Мои группы')}
        </NavLink>
        <div className="mt-2 flex flex-col gap-0.5 pl-2">
          {groups.isPending && <Skeleton className="mx-3 h-8" />}
          {groups.data?.map((group) => (
            <NavLink
              key={group.id}
              to={paths.group(group.id)}
              className={({ isActive }) =>
                cn(
                  'truncate rounded-[var(--radius-control)] px-3 py-2 text-sm',
                  isActive ? 'bg-raised font-medium text-heading' : 'text-muted hover:text-text',
                )
              }
            >
              {group.name}
            </NavLink>
          ))}
        </div>
        <NavLink to={paths.newGroup} className={cn(linkClass({ isActive: false }), 'mt-3')}>
          <Icon name="plus" /> {t('Создать группу')}
        </NavLink>
        <NavLink to={paths.join()} className={linkClass}>
          <Icon name="tag" /> {t('Вступить по коду')}
        </NavLink>
      </nav>
      <div className="flex items-center gap-2 px-3">
        <LanguageSwitcher />
        <ThemeToggle className="size-11" />
      </div>
      {user && (
        <NavLink to={paths.profile} className={linkClass}>
          <Avatar name={user.displayName} ornament={user.avatarOrnament} src={user.avatarUrl} size="sm" />
          <span className="truncate">{user.displayName}</span>
        </NavLink>
      )}
    </aside>
  );
}
