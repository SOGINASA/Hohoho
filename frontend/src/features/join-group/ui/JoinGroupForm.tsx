import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { normalizeCode } from '../api/join-group';

const pretty = (code: string) => (code.length > 3 ? `${code.slice(0, 3)}-${code.slice(3)}` : code);

/** Ввод кода: шесть символов двумя тройками, вставка из буфера целиком */
export function JoinGroupForm({
  onSubmitCode,
  pending,
  error,
}: {
  onSubmitCode: (code: string) => void;
  pending?: boolean;
  error?: unknown;
}) {
  const t = useTranslation();
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== 6) return setLocalError('В коде шесть символов, например K7M-QX4');
    setLocalError(null);
    onSubmitCode(code);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField label={t('Код приглашения')} error={localError ?? (error ? getErrorMessage(error) : null)}>
        <Input
          value={pretty(code)}
          onChange={(event) => setCode(normalizeCode(event.target.value))}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="K7M-QX4"
          maxLength={7}
          className="min-h-16 text-center font-display text-3xl tracking-[0.25em] uppercase tabular"
        />
      </FormField>
      <Button type="submit" loading={pending} disabled={code.length !== 6} block>
        {t('Найти группу')}
      </Button>
    </form>
  );
}
