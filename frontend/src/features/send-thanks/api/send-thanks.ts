import type { ThanksDto } from '@/entities/gift';
import { http } from '@/shared/api';
import { resizeImage } from '@/shared/lib/image';

export interface ThanksInput {
  text: string;
  photo: File | null;
}

/** multipart: text и необязательное photo (уже уменьшенное до 1280 px) */
export async function sendThanks(groupId: string, input: ThanksInput) {
  const body = new FormData();
  body.append('text', input.text.trim());
  if (input.photo) body.append('photo', await resizeImage(input.photo), 'thanks.jpg');
  return http<{ thanks: ThanksDto }>(`/groups/${groupId}/thanks`, { method: 'POST', body });
}
