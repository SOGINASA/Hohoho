import { t as translate } from '@/shared/lib/i18n';
/**
 * Уменьшает фото до maxSide по длинной стороне и пережимает в JPEG.
 * С телефона фото весит 3–8 МБ; серверу и получателю хватит 1280 px.
 */
export async function resizeImage(file: File, maxSide = 1280, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error(translate('Нужна картинка'));
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(translate('Не удалось обработать фото')))),
      'image/jpeg',
      quality,
    ),
  );
}
