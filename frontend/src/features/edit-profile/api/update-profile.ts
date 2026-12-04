import type { UserDto } from '@/entities/session';
import { http } from '@/shared/api';

export interface ProfileInput {
  fullName?: string;
  avatarOrnament?: number | null;
}

export const updateProfile = (input: ProfileInput) =>
  http<{ user: UserDto }>('/auth/profile', {
    method: 'PUT',
    body: {
      ...(input.fullName !== undefined && { full_name: input.fullName.trim() }),
      ...(input.avatarOrnament !== undefined && { avatar_ornament: input.avatarOrnament }),
    },
  });
