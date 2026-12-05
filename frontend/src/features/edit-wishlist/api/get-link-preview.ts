import { http } from '@/shared/api';
import type { Currency } from '@/shared/lib/money';

export interface LinkPreviewDto {
  title: string | null;
  price_minor: number | null;
  currency: Currency | null;
  image_url: string | null;
  site: string | null;
}

/** Сервер сам открывает страницу товара (с защитой от SSRF) и достаёт название, цену и картинку */
export const getLinkPreview = (url: string, signal?: AbortSignal) =>
  http<{ preview: LinkPreviewDto }>('/link-preview', { method: 'POST', body: { url }, signal }).then(
    (response) => response.preview,
  );
