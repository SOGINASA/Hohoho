import { validatePublicUrl } from '@/shared/lib/url';
import type { GiftInput } from './gift-input.types';

const MAX_PHOTO = 5 * 1024 * 1024;

export function validateGiftInput(input: GiftInput): string | null {
  switch (input.kind) {
    case 'link': {
      const result = validatePublicUrl(input.url);
      return result.ok ? null : result.reason;
    }
    case 'photo':
      if (!input.file) return 'Выбери фото подарка';
      if (!input.file.type.startsWith('image/')) return 'Нужна картинка';
      if (input.file.size > MAX_PHOTO) return 'Фото больше 5 МБ, выбери поменьше';
      return null;
    case 'description':
      return input.text.trim().length < 3 ? 'Опиши подарок хотя бы парой слов' : null;
  }
}
