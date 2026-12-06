import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { toast } from '@/shared/ui/toast';
import { useEditProfile } from '../model/use-edit-profile';

export function ProfileForm({ initialName }: { initialName: string }) {
  const t = useTranslation();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const edit = useEditProfile();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Имя не может быть пустым');
    setError(null);
    edit.mutate(
      { fullName: name },
      {
        onSuccess: () => toast(t('Имя сохранено'), 'success'),
        onError: (failure) => setError(getErrorMessage(failure)),
      },
    );
  };

  const dirty = name.trim() !== initialName;
  return (
    <form onSubmit={submit} className="flex flex-col">
      <label htmlFor="profile-name" className="mb-1.5 px-4 text-[13px] font-medium text-muted">
        {t('Имя')}
      </label>
      <div className="flex items-center gap-2 rounded-[var(--radius-card)] bg-raised pr-2 shadow-card">
        <input
          id="profile-name"
          value={name}
          maxLength={60}
          autoComplete="given-name"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby="profile-name-hint"
          onChange={(event) => setName(event.target.value)}
          className="min-h-[50px] min-w-0 flex-1 rounded-[var(--radius-card)] bg-transparent px-4 text-[17px] focus:outline-none"
        />
        <Button
          type="submit"
          size="sm"
          loading={edit.isPending}
          className={dirty ? '' : 'pointer-events-none opacity-0'}
          tabIndex={dirty ? 0 : -1}
        >
          {t('Готово')}
        </Button>
      </div>
      <p
        id="profile-name-hint"
        className={`mt-1.5 px-4 text-[13px] leading-[18px] ${error ? 'text-danger' : 'text-muted'}`}
      >
        {error ?? t('Его видят участники твоих групп')}
      </p>
    </form>
  );
}
