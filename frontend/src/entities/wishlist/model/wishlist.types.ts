import type { Currency, Money } from '@/shared/lib/money';

export interface WishlistItemDto {
  id: string;
  title: string;
  comment: string;
  url: string | null;
  /** Из превью ссылки, если бэкенд смог его получить */
  image_url?: string | null;
  price_minor?: number | null;
  currency?: Currency | null;
}

export interface WishlistDto {
  items: WishlistItemDto[];
  do_not_gift: string;
  /** Чем человек увлекается: подсказка Санте, когда конкретных желаний мало */
  interests?: string;
  sizes: { clothing: string | null; shoes: string | null; ring: string | null };
}

export interface WishlistItem {
  id: string;
  title: string;
  comment: string;
  url: string | null;
  imageUrl: string | null;
  price: Money | null;
}

export interface Sizes {
  clothing: string | null;
  shoes: string | null;
  ring: string | null;
}

export interface Wishlist {
  items: WishlistItem[];
  doNotGift: string;
  interests: string;
  sizes: Sizes;
}

export const mapWishlistItem = (dto: WishlistItemDto): WishlistItem => ({
  id: dto.id,
  title: dto.title,
  comment: dto.comment,
  url: dto.url,
  imageUrl: dto.image_url ?? null,
  price: dto.price_minor && dto.currency ? { amountMinor: dto.price_minor, currency: dto.currency } : null,
});

export const mapWishlist = (dto: WishlistDto): Wishlist => ({
  items: dto.items.map(mapWishlistItem),
  doNotGift: dto.do_not_gift,
  interests: dto.interests ?? '',
  sizes: { ...dto.sizes },
});

export const isWishlistEmpty = (wishlist: Wishlist) =>
  wishlist.items.length === 0 &&
  !wishlist.doNotGift.trim() &&
  !wishlist.interests.trim() &&
  !Object.values(wishlist.sizes).some(Boolean);

/** «что не дарить» хранится текстом; показываем пунктами по строкам и запятым */
export const splitDoNotGift = (value: string) =>
  value
    .split(/[\n,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
