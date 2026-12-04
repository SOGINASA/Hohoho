import { http, HttpResponse } from 'msw';
import { db, emptyWishlist, save, uid } from '../db';
import { API, fail, guardGroup, latency } from './utils';

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export const wishlistHandlers = [
  http.get(`${API}/groups/:groupId/wishlist`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    return HttpResponse.json({
      wishlist: db().wishlists[`${guard.group.id}:${guard.me.id}`] ?? emptyWishlist(),
    });
  }),

  http.post(`${API}/groups/:groupId/wishlist/items`, async ({ request, params }) => {
    await latency();
    const guard = guardGroup(request, params.groupId);
    if (!guard.ok) return guard.response;
    const body = (await request.json()) as { title?: string; comment?: string; url?: string | null };
    const title = clean(body.title, 120);
    if (!title) return fail(400, 'Напиши, что хочешь', 'validation');
    const key = `${guard.group.id}:${guard.me.id}`;
    const wishlist = (db().wishlists[key] ??= emptyWishlist());
    const item = { id: uid(), title, comment: clean(body.comment, 500), url: clean(body.url, 500) || null };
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
    const body = (await request.json()) as { title?: string; comment?: string; url?: string | null };
    if (body.title !== undefined) {
      const title = clean(body.title, 120);
      if (!title) return fail(400, 'Напиши, что хочешь', 'validation');
      item.title = title;
    }
    if (body.comment !== undefined) item.comment = clean(body.comment, 500);
    if (body.url !== undefined) item.url = clean(body.url, 500) || null;
    save();
    return HttpResponse.json({ item });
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
    const body = (await request.json()) as { do_not_gift?: string; sizes?: Record<string, string | null> };
    const key = `${guard.group.id}:${guard.me.id}`;
    const wishlist = (db().wishlists[key] ??= emptyWishlist());
    if (body.do_not_gift !== undefined) wishlist.do_not_gift = clean(body.do_not_gift, 500);
    if (body.sizes) {
      wishlist.sizes = {
        clothing: clean(body.sizes.clothing, 10) || null,
        shoes: clean(body.sizes.shoes, 10) || null,
        ring: clean(body.sizes.ring, 10) || null,
      };
    }
    save();
    return HttpResponse.json({ wishlist });
  }),
];
