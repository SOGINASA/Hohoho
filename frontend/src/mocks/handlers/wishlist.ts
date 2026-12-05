import { http, HttpResponse } from 'msw';
import { db, emptyWishlist, save, uid, type DbWishlist, type DbWishlistItem } from '../db';
import { API, fail, guardGroup, latency } from './utils';

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const CURRENCIES = ['KZT', 'RUB', 'USD'] as const;

interface ItemBody {
  title?: string;
  comment?: string;
  url?: string | null;
  image_url?: string | null;
  price_minor?: number | null;
  currency?: string | null;
}

/** Старые записи без новых полей отдаём в полном виде */
export const normalizeWishlist = (wishlist: DbWishlist): DbWishlist => ({
  ...wishlist,
  interests: wishlist.interests ?? '',
  items: wishlist.items.map((item) => ({
    ...item,
    image_url: item.image_url ?? null,
    price_minor: item.price_minor ?? null,
    currency: item.currency ?? null,
  })),
});

/** Картинка и цена приходят из превью ссылки; принимаем только https-картинки и разумную цену */
function applyExtras(item: DbWishlistItem, body: ItemBody) {
  if (body.image_url !== undefined) {
    const image = clean(body.image_url, 500);
    item.image_url = /^https:\/\//.test(image) ? image : null;
  }
  if (body.price_minor !== undefined) {
    const price = Number(body.price_minor);
    item.price_minor = Number.isInteger(price) && price > 0 && price < 1e12 ? price : null;
  }
  if (body.currency !== undefined)
    item.currency = CURRENCIES.find((currency) => currency === body.currency) ?? null;
}

export const wishlistHandlers = [
  http.get(`${API}/groups/:groupId/wishlist`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    return HttpResponse.json({
      wishlist: normalizeWishlist(db().wishlists[`${guard.group.id}:${guard.me.id}`] ?? emptyWishlist()),
    });
  }),

  http.post(`${API}/groups/:groupId/wishlist/items`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const body = (await request.json()) as ItemBody;
    const title = clean(body.title, 120);
    if (!title) return fail(400, 'Напиши, что хочешь', 'validation');
    const key = `${guard.group.id}:${guard.me.id}`;
    const wishlist = (db().wishlists[key] ??= emptyWishlist());
    const item: DbWishlistItem = {
      id: uid(),
      title,
      comment: clean(body.comment, 500),
      url: clean(body.url, 500) || null,
      image_url: null,
      price_minor: null,
      currency: null,
    };
    applyExtras(item, body);
    wishlist.items.push(item);
    save();
    return HttpResponse.json({ item }, { status: 201 });
  }),

  http.patch(`${API}/groups/:groupId/wishlist/items/:itemId`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const wishlist = db().wishlists[`${guard.group.id}:${guard.me.id}`];
    const item = wishlist?.items.find((entry) => entry.id === params.itemId);
    if (!item) return fail(404, 'Такой позиции нет', 'not_found');
    const body = (await request.json()) as ItemBody;
    if (body.title !== undefined) {
      const title = clean(body.title, 120);
      if (!title) return fail(400, 'Напиши, что хочешь', 'validation');
      item.title = title;
    }
    if (body.comment !== undefined) item.comment = clean(body.comment, 500);
    if (body.url !== undefined) item.url = clean(body.url, 500) || null;
    applyExtras(item, body);
    save();
    return HttpResponse.json({ item: normalizeWishlist({ ...emptyWishlist(), items: [item] }).items[0] });
  }),

  http.delete(`${API}/groups/:groupId/wishlist/items/:itemId`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const wishlist = db().wishlists[`${guard.group.id}:${guard.me.id}`];
    if (wishlist) wishlist.items = wishlist.items.filter((entry) => entry.id !== params.itemId);
    save();
    return new HttpResponse(null, { status: 204 });
  }),

  http.put(`${API}/groups/:groupId/wishlist/preferences`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const body = (await request.json()) as {
      do_not_gift?: string;
      interests?: string;
      sizes?: Record<string, string | null>;
    };
    const key = `${guard.group.id}:${guard.me.id}`;
    const wishlist = (db().wishlists[key] ??= emptyWishlist());
    if (body.do_not_gift !== undefined) wishlist.do_not_gift = clean(body.do_not_gift, 500);
    if (body.interests !== undefined) wishlist.interests = clean(body.interests, 300);
    if (body.sizes) {
      wishlist.sizes = {
        clothing: clean(body.sizes.clothing, 10) || null,
        shoes: clean(body.sizes.shoes, 10) || null,
        ring: clean(body.sizes.ring, 10) || null,
      };
    }
    save();
    return HttpResponse.json({ wishlist: normalizeWishlist(wishlist) });
  }),
];
