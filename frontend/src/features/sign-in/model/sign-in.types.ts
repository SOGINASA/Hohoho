export interface SignInValues {
  email: string;
  password: string;
}

export interface SignUpValues extends SignInValues {
  fullName: string;
}

export function validateCredentials(values: SignInValues): Partial<Record<keyof SignInValues, string>> {
  const errors: Partial<Record<keyof SignInValues, string>> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()))
    errors.email = 'Проверь почту: нужен адрес вида name@mail.kz';
  if (values.password.length < 6) errors.password = 'Пароль — минимум 6 символов';
  return errors;
}
