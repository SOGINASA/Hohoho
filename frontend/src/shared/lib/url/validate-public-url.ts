/**
 * Проверка для удобства ввода. Настоящую проверку (SSRF, приватные адреса) делает сервер,
 * когда загружает превью товара (architecture.md, раздел 10).
 */
export function validatePublicUrl(value: string): { ok: true; url: URL } | { ok: false; reason: string } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, reason: 'Вставь ссылку' };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false, reason: 'Это не похоже на ссылку' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    return { ok: false, reason: 'Нужна ссылка на сайт' };
  if (!url.hostname.includes('.') || url.hostname === 'localhost')
    return { ok: false, reason: 'Нужна ссылка на сайт' };
  return { ok: true, url };
}

/** «kaspi.kz» из «https://www.kaspi.kz/shop/p/...» — для бирки товара. */
export const shopDomain = (value: string) => {
  const result = validatePublicUrl(value);
  return result.ok ? result.url.hostname.replace(/^www\./, '') : null;
};
