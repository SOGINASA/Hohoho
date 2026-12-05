import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { useSignUp, validateSignUp, type SignUpErrors } from '../model/use-sign-up';

export function SignUpForm({ onSuccess }: { onSuccess: () => void }) {
  const t = useTranslation();
  const [values, setValues] = useState({ fullName: '', email: '', password: '' });
  const [errors, setErrors] = useState<SignUpErrors>({});
  const signUp = useSignUp();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateSignUp(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    signUp.mutate(values, { onSuccess });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField label={t('Имя')} hint={t('Так тебя увидят в группе')} error={errors.fullName}>
        <Input
          autoComplete="given-name"
          value={values.fullName}
          maxLength={60}
          onChange={(event) => setValues({ ...values, fullName: event.target.value })}
          placeholder={t('Айгерим')}
        />
      </FormField>
      <FormField
        label={t('Почта')}
        hint={t('Сюда придут напоминания о жеребьёвке и вручении')}
        error={errors.email}
      >
        <Input
          type="email"
          autoComplete="email"
          inputMode="email"
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
          placeholder="name@mail.kz"
        />
      </FormField>
      <FormField label={t('Пароль')} hint={t('Минимум 6 символов')} error={errors.password}>
        <Input
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={(event) => setValues({ ...values, password: event.target.value })}
        />
      </FormField>
      {signUp.isError && (
        <p role="alert" className="text-danger">
          {getErrorMessage(signUp.error)}
        </p>
      )}
      <Button type="submit" loading={signUp.isPending} block>
        {t('Создать аккаунт')}
      </Button>
    </form>
  );
}
