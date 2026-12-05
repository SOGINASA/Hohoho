import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { getErrorMessage } from '@/shared/api';
import { FormField } from '@/shared/ui/form-field';
import { Textarea } from '@/shared/ui/textarea';
import { useWishlistPreferences } from '../model/use-wishlist-preferences';
import { SaveStatus } from './SaveStatus';

/** Автосохранение при уходе из поля, подпись «сохранено» карандашным цветом */
export function DoNotGiftField({ groupId, initial }: { groupId: string; initial: string }) {
  const t = useTranslation();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(false);
  const save = useWishlistPreferences(groupId);

  // Пришло новое значение с сервера: подхватываем его при рендере, без эффекта
  const [synced, setSynced] = useState(initial);
  if (initial !== synced) {
    setSynced(initial);
    setValue(initial);
  }

  const commit = () => {
    if (value.trim() === initial.trim()) return;
    save.mutate(
      { doNotGift: value },
      {
        onSuccess: () => {
          setSaved(true);
          setTimeout(() => setSaved(false), 2400);
        },
      },
    );
  };

  return (
    <FormField
      label={<span className="text-danger">{t('Что не дарить')}</span>}
      hint={
        <SaveStatus pending={save.isPending} saved={saved} idle={t('Через запятую или с новой строки')} />
      }
      error={save.isError ? t('{0} Текст на месте, попробуй ещё раз.', getErrorMessage(save.error)) : null}
    >
      <Textarea
        value={value}
        maxLength={500}
        rows={2}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        placeholder={t('свечи, носки с оленями, сладкое')}
      />
    </FormField>
  );
}
