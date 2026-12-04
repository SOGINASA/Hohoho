import type { AuthResponseDto } from '@/entities/session';
import { http } from '@/shared/api';

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
}

export const signUp = (values: SignUpInput) =>
  http<AuthResponseDto>('/auth/register', {
    method: 'POST',
    anonymous: true,
    body: {
      email: values.email.trim().toLowerCase(),
      password: values.password,
      full_name: values.fullName.trim(),
    },
  });
