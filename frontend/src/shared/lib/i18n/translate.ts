import { kk } from './kk';
import { getLocale, useLocaleStore } from './locale.store';

/** Русские исходные строки служат ключами; параметры не переводятся. */
export function t(message: string, ...values: (string | number)[]): string {
  const translated = getLocale() === 'kk' && Object.hasOwn(kk, message) ? kk[message]! : message;
  return translated.replace(/\{(\d+)\}/g, (placeholder, index: string) =>
    values[Number(index)] === undefined ? placeholder : String(values[Number(index)]),
  );
}

/** Подписывает компонент на язык, включая подписи из статических справочников. */
export function useTranslation() {
  useLocaleStore((state) => state.locale);
  return t;
}
