import { t as translate } from '@/shared/lib/i18n';
import type { UserDto } from '@/entities/session';
import { http } from '@/shared/api';

const SIZE = 256;

/** Уменьшаем фото на клиенте до 256×256: экономим трафик и не отправляем лишнего (раздел про минимум данных) */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  context.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(translate('Не удалось обработать фото')))),
      'image/jpeg',
      0.85,
    ),
  );
}

export async function uploadAvatar(file: File) {
  if (!file.type.startsWith('image/')) throw new Error(translate('Нужна картинка'));
  const body = new FormData();
  body.append('file', await shrink(file), 'avatar.jpg');
  return http<{ user: UserDto }>('/auth/avatar', { method: 'POST', body });
}
