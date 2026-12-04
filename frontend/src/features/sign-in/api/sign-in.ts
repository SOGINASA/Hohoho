import type { AuthResponseDto } from '@/entities/session';
import { http } from '@/shared/api';
import type { SignInValues } from '../model/sign-in.types';

export const signIn = (values: SignInValues) =>
  http<AuthResponseDto>('/auth/login', {
    method: 'POST',
    anonymous: true,
    body: { email: values.email.trim().toLowerCase(), password: values.password },
  });
