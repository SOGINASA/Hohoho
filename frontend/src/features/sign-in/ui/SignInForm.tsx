import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { validateCredentials, type SignInValues } from '../model/sign-in.types';
import { useSignIn } from '../model/use-sign-in';

export function SignInForm({ onSuccess }: { onSuccess: () => void }) {
  const t = useTranslation();
  const [values, setValues] = useState<SignInValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof SignInValues, string>>>({});
  const signIn = useSignIn();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateCredentials(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    signIn.mutate(values, { onSuccess });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField label={t('Почта')} error={errors.email}>
        <Input
          type="email"
          autoComplete="email"
          inputMode="email"
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
          placeholder="name@mail.kz"
        />
      </FormField>
      <FormField label={t('Пароль')} error={errors.password}>
        <Input
          type="password"
          autoComplete="current-password"
          value={values.password}
          onChange={(event) => setValues({ ...values, password: event.target.value })}
        />
      </FormField>
      {signIn.isError && (
        <p role="alert" className="text-danger">
          {getErrorMessage(signIn.error)}
        </p>
      )}
      <Button type="submit" loading={signIn.isPending} block>
        {t('Войти')}
      </Button>
    </form>
  );
}
