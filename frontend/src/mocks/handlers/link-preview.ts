import { http, HttpResponse } from 'msw';
import { API, fail, latency, viewer } from './utils';

/** Магазины, которые мок «узнаёт»: название сайта и примерная цена */
const SHOPS: Record<string, { site: string; price?: number }> = {
  'kaspi.kz': { site: 'Kaspi', price: 1_290_000 },
  'ozon.kz': { site: 'Ozon', price: 890_000 },
  'ozon.ru': { site: 'Ozon' },
  'wildberries.kz': { site: 'Wildberries', price: 650_000 },
  'wildberries.ru': { site: 'Wildberries' },
  'technodom.kz': { site: 'Technodom', price: 2_490_000 },
};

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$)/;

/** Название из последнего осмысленного куска пути: /shop/p/karkasson-100000/ → «Karkasson» */
function titleFromPath(url: URL) {
  const segment = url.pathname
    .split('/')
    .filter(Boolean)
    .reverse()
    .find((part) => /[a-zа-я]{3,}/i.test(part) && !/^(p|shop|product|catalog|item)$/i.test(part));
  if (!segment) return null;
  const words = decodeURIComponent(segment)
    .replace(/\.[a-z]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\d{4,}\b/g, '')
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : null;
}

export const linkPreviewHandlers = [
  http.post(`${API}/link-preview`, async ({ request }) => {
    await latency();
    if (!viewer(request)) return fail(401, 'Нужно войти');
    const { url: raw } = (await request.json()) as { url?: string };
    let url: URL;
    try {
      url = new URL(String(raw ?? ''));
    } catch {
      return fail(400, 'Это не похоже на ссылку', 'validation');
    }
    if (!/^https?:$/.test(url.protocol) || PRIVATE_HOST.test(url.hostname))
      return fail(400, 'Такую ссылку открыть нельзя', 'validation');
    const host = url.hostname.replace(/^www\./, '');
    const shop = SHOPS[host];
    const title = titleFromPath(url);
    if (!title && !shop) return fail(422, 'Не получилось прочитать страницу', 'preview_unavailable');
    return HttpResponse.json({
      preview: {
        title,
        price_minor: shop?.price ?? null,
        currency: shop?.price ? 'KZT' : null,
        image_url: null,
        site: shop?.site ?? host,
      },
    });
  }),
];
