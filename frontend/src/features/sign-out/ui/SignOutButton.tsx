import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { Icon } from '@/shared/ui/icon';
import { ListItem } from '@/shared/ui/list';
import { useSignOut } from '../model/use-sign-out';

/** asRow — строка в сгруппированном списке (профиль на телефоне) */
export function SignOutButton({ asRow }: { asRow?: boolean } = {}) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const signOut = useSignOut();
  const dialog = (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title={t('Выйти?')}
      description={t('Черновики сообщений удалятся. Группы и вишлисты останутся на сервере.')}
      footer={
        <>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {t('Остаться')}
          </Button>
          <Button loading={signOut.isPending} onClick={() => signOut.mutate()}>
            {t('Выйти')}
          </Button>
        </>
      }
    />
  );
  if (asRow)
    return (
      <ListItem icon="logout" tint="muted" title={t('Выйти')} onClick={() => setOpen(true)} extra={dialog} />
    );
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Icon name="logout" size={20} /> {t('Выйти')}
      </Button>
      {dialog}
    </>
  );
}
