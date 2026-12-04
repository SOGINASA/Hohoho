import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mapUser, sessionKeys, type Session } from '@/entities/session';
import { tokenMemory, useViewerStore } from '@/shared/auth';
import { signUp } from '../api/sign-up';

export function useSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signUp,
    onSuccess: (response) => {
      tokenMemory.setAccess(response.access_token);
      tokenMemory.setRefresh(response.refresh_token);
      const session: Session = { user: mapUser(response.user) };
      useViewerStore.getState().setViewerId(session.user.id);
      queryClient.setQueryData(sessionKeys.all, session);
    },
  });
}

export interface SignUpErrors {
  fullName?: string;
  email?: string;
  password?: string;
}

export function validateSignUp(values: { fullName: string; email: string; password: string }): SignUpErrors {
  const errors: SignUpErrors = {};
  if (!values.fullName.trim()) errors.fullName = 'Как тебя называть в группе?';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()))
    errors.email = 'Проверь почту: нужен адрес вида name@mail.kz';
  if (values.password.length < 6) errors.password = 'Пароль — минимум 6 символов';
  return errors;
}
