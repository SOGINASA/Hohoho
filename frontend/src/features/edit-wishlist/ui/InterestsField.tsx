import { useState } from 'react';
import { getErrorMessage } from '@/shared/api';
import { FormField } from '@/shared/ui/form-field';
import { Textarea } from '@/shared/ui/textarea';
import { useWishlistPreferences } from '../model/use-wishlist-preferences';
import { SaveStatus } from './SaveStatus';

/** Чем увлекаешься: подсказка Санте, если конкретных желаний мало. Сохраняется при уходе из поля. */
export function InterestsField({ groupId, initial }: { groupId: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(false);
  const save = useWishlistPreferences(groupId);

  const [synced, setSynced] = useState(initial);
  if (initial !== synced) {
    setSynced(initial);
    setValue(initial);
  }

  const commit = () => {
    if (value.trim() === initial.trim()) return;
    save.mutate(
      { interests: value },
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
      label="Интересы"
      optional
      hint={
        <SaveStatus
          pending={save.isPending}
          saved={saved}
          idle={'Хобби, любимые вещи — Санте будет от чего оттолкнуться'}
        />
      }
      error={save.isError ? `${getErrorMessage(save.error)} Текст на месте, попробуй ещё раз.` : null}
    >
      <Textarea
        value={value}
        maxLength={300}
        rows={2}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        placeholder="настолки, походы, чай, комиксы"
      />
    </FormField>
  );
}
