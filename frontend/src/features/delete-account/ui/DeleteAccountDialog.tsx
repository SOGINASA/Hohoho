import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { ListItem } from '@/shared/ui/list';
import { CONFIRM_WORD, useDeleteAccount } from '../model/use-delete-account';

export function DeleteAccountDialog({ asRow }: { asRow?: boolean } = {}) {
  const t = useTranslation();
  const confirmWord = t(CONFIRM_WORD);
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const remove = useDeleteAccount();
  const close = () => {
    setOpen(false);
    setWord('');
  };

  const dialog = (
    <Dialog
      open={open}
      onClose={close}
      title={t('Удалить аккаунт?')}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('Не удалять')}
          </Button>
          <Button
            variant="danger"
            disabled={word.trim().toUpperCase() !== confirmWord}
            loading={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t('Удалить навсегда')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <p>{t('Удалятся имя, почта, аватар и вишлисты. Вернуть их будет нельзя.')}</p>
        <p className="text-muted">
          {t(
            'Из групп, где жеребьёвки ещё не было, ты просто выйдешь. Там, где она уже прошла, твой Санта и получатель увидят «Удалённый участник» — пары не пересобираются, чтобы никто не узнал лишнего.',
          )}
        </p>
        <FormField
          label={t('Чтобы подтвердить, напиши {0}', confirmWord)}
          error={remove.isError ? getErrorMessage(remove.error) : null}
        >
          <Input
            value={word}
            onChange={(event) => setWord(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
          />
        </FormField>
      </div>
    </Dialog>
  );
  if (asRow)
    return (
      <ListItem
        icon="trash"
        tint="cranberry"
        title={t('Удалить аккаунт')}
        destructive
        onClick={() => setOpen(true)}
        extra={dialog}
      />
    );
  return (
    <>
      <Button variant="ghost" className="text-danger" onClick={() => setOpen(true)}>
        {t('Удалить аккаунт')}
      </Button>
      {dialog}
    </>
  );
}
