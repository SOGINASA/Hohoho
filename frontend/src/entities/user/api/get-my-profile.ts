import { http } from '@/shared/api';

export interface ProfileDto {
  id: number | string;
  email: string | null;
  nickname: string | null;
  full_name: string | null;
  avatar_ornament?: number | null;
  avatar_url?: string | null;
  notification_channel?: 'email' | 'telegram' | 'none';
  telegram_linked?: boolean;
}

export async function getMyProfile(signal?: AbortSignal) {
  const response = await http<{ data: { user: ProfileDto } }>('/auth/me', { signal });
  return response.data.user;
}
