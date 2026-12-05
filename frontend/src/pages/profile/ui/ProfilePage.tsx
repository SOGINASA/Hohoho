import { useTranslation } from '@/shared/lib/i18n';
import { useSessionQuery } from '@/entities/session';
import { NotificationSettings } from '@/features/configure-notifications';
import { TelegramConnect } from '@/features/connect-telegram';
import { DeleteAccountDialog } from '@/features/delete-account';
import { AvatarPicker, ProfileForm } from '@/features/edit-profile';
import { SignOutButton } from '@/features/sign-out';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { usePreferences } from '@/shared/lib/preferences';
import { Avatar } from '@/shared/ui/avatar';
import { List, ListItem } from '@/shared/ui/list';
import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { Switch } from '@/shared/ui/switch';

function SnowToggle() {
  const t = useTranslation();
  const snow = usePreferences((state) => state.snow);
  const setSnow = usePreferences((state) => state.setSnow);
  return (
    <List
      header={t('На этом устройстве')}
      footer={t('Включил — идёт снег, выключил — не идёт. Только у тебя.')}
    >
      <ListItem
        icon="snowflake"
        tint="night"
        title={t('Снег')}
        trailing={<Switch checked={snow} onChange={setSnow} label={t('Снег')} />}
      />
    </List>
  );
}

export function ProfilePage() {
  const t = useTranslation();
  const { data } = useSessionQuery();
  useDocumentTitle([t('Профиль')]);
  if (!data) return null;
  const user = data.user;

  return (
    <PageContainer>
      <PageHeader title={t('Профиль')} />
      <div className="flex flex-col gap-7">
        {/* Карточка как «Apple ID» в Настройках */}
        <div className="flex items-center gap-4 rounded-[var(--radius-card)] bg-raised p-4 shadow-card">
          <Avatar name={user.displayName} ornament={user.avatarOrnament} src={user.avatarUrl} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-display text-[22px] leading-7 font-semibold text-heading">
              {user.displayName}
            </p>
            {user.email && <p className="truncate text-[15px] text-muted">{user.email}</p>}
          </div>
        </div>
        <ProfileForm key={user.displayName} initialName={user.displayName} />
        <AvatarPicker name={user.displayName} current={user.avatarOrnament} photoUrl={user.avatarUrl} />
        <NotificationSettings current={user.notificationChannel} telegramConnected={user.telegramConnected} />
        <TelegramConnect connected={user.telegramConnected} />
        <SnowToggle />
        <List header={t('Язык интерфейса')} footer={t('Выбор сохранится на этом устройстве.')}>
          <li className="px-4 py-3">
            <LanguageSwitcher />
          </li>
        </List>
        <List
          header={t('Аккаунт')}
          footer={t('Храним только имя, почту и аватар. Телефон и адрес не спрашиваем.')}
        >
          <SignOutButton asRow />
          <DeleteAccountDialog asRow />
        </List>
      </div>
    </PageContainer>
  );
}
