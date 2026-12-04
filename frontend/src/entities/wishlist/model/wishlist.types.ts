export interface WishlistItemDto {
  id: string;
  title: string;
  comment: string;
  url: string | null;
}

export interface WishlistDto {
  items: WishlistItemDto[];
  do_not_gift: string;
  sizes: { clothing: string | null; shoes: string | null; ring: string | null };
}

export interface WishlistItem {
  id: string;
  title: string;
  comment: string;
  url: string | null;
}

export interface Sizes {
  clothing: string | null;
  shoes: string | null;
  ring: string | null;
}

export interface Wishlist {
  items: WishlistItem[];
  doNotGift: string;
  sizes: Sizes;
}

export const mapWishlist = (dto: WishlistDto): Wishlist => ({
  items: dto.items.map((item) => ({ ...item })),
  doNotGift: dto.do_not_gift,
  sizes: { ...dto.sizes },
});

export const isWishlistEmpty = (wishlist: Wishlist) =>
  wishlist.items.length === 0 && !wishlist.doNotGift.trim() && !Object.values(wishlist.sizes).some(Boolean);

/** «что не дарить» хранится текстом; показываем пунктами по строкам и запятым */
export const splitDoNotGift = (value: string) =>
  value
    .split(/[\n,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
