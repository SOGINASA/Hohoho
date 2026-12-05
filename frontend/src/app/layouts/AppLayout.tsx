import { Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import { useGroupsQuery } from '@/entities/group';
import { daysUntil } from '@/shared/lib/date';
import { usePreferences } from '@/shared/lib/preferences';
import { useTelegramBackButton } from '@/shared/lib/telegram';
import { paths } from '@/shared/routes';
import { Snow } from '@/shared/ui/snow';
import { DesktopNavigation } from './DesktopNavigation';
import { MobileNavigation } from './MobileNavigation';

const rootNav = [
  { to: paths.groups, label: 'Группы', icon: 'hat' as const, end: true },
  { to: paths.join(), label: 'По коду', icon: 'tag' as const },
  { to: paths.profile, label: 'Профиль', icon: 'user' as const },
];

/** Снег только в день жеребьёвки или вручения какой-нибудь из групп (раздел 7, п. 36) */
function useSnowToday() {
  const snow = usePreferences((state) => state.snow);
  const groups = useGroupsQuery();
  if (!snow || !groups.data) return false;
  return groups.data.some(
    (group) =>
      daysUntil(group.drawAt, group.timezone) === 0 || daysUntil(group.exchangeAt, group.timezone) === 0,
  );
}

export function AppLayout() {
  const inGroup = useMatch('/groups/:groupId/*');
  const isNewGroup = useMatch(paths.newGroup);
  const snow = useSnowToday();
  const navigate = useNavigate();
  const { pathname, key } = useLocation();
  // В Telegram «Назад» — системная кнопка в шапке. На корневых экранах её нет.
  const isRoot = rootNav.some((item) => item.to === pathname);
  useTelegramBackButton(
    isRoot ? null : () => void (key === 'default' ? navigate(paths.groups) : navigate(-1)),
  );

  return (
    <div className="flex min-h-dvh">
      <DesktopNavigation />
      <div className="pb-tabbar min-w-0 flex-1">
        <Outlet />
      </div>
      {/* Внутри группы нижнюю панель рисует GroupLayout */}
      {(!inGroup || isNewGroup) && <MobileNavigation items={rootNav} label="Основное меню" />}
      {snow && <Snow />}
    </div>
  );
}
