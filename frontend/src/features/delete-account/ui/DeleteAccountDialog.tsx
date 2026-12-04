import { useState } from 'react';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { ListItem } from '@/shared/ui/list';
import { CONFIRM_WORD, useDeleteAccount } from '../model/use-delete-account';

export function DeleteAccountDialog({ asRow }: { asRow?: boolean } = {}) {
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
      title="Удалить аккаунт?"
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Не удалять
          </Button>
          <Button
            variant="danger"
            disabled={word.trim().toUpperCase() !== CONFIRM_WORD}
            loading={remove.isPending}
            onClick={() => remove.mutate()}
          >
            Удалить навсегда
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <p>Удалятся имя, почта, аватар и вишлисты. Вернуть их будет нельзя.</p>
        <p className="text-muted">
          Из групп, где жеребьёвки ещё не было, ты просто выйдешь. Там, где она уже прошла, твой Санта и
          получатель увидят «Удалённый участник» — пары не пересобираются, чтобы никто не узнал лишнего.
        </p>
        <FormField
          label={`Чтобы подтвердить, напиши ${CONFIRM_WORD}`}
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
        title="Удалить аккаунт"
        destructive
        onClick={() => setOpen(true)}
        extra={dialog}
      />
    );
  return (
    <>
      <Button variant="ghost" className="text-danger" onClick={() => setOpen(true)}>
        Удалить аккаунт
      </Button>
      {dialog}
    </>
  );
}
