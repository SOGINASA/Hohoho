import type { Currency } from '@/shared/lib/money';

/** Состояние мок-сервера. Живёт в localStorage браузера: вкладки и окна видят одни данные. */
export interface DbUser {
  id: string;
  email: string;
  password: string;
  full_name: string;
  avatar_ornament: number | null;
  avatar_url?: string | null;
  notification_channel: 'email' | 'telegram' | 'none';
}

export interface DbMessage {
  id: string;
  from: 'giver' | 'recipient';
  text: string;
  sent_at: string;
  client_id: string | null;
}

export interface DbConversation {
  id: string;
  giver_id: string;
  recipient_id: string;
  mitten: number;
  messages: DbMessage[];
  read_at: { giver: string | null; recipient: string | null };
}

export interface DbWishlist {
  items: { id: string; title: string; comment: string; url: string | null }[];
  do_not_gift: string;
  sizes: { clothing: string | null; shoes: string | null; ring: string | null };
}

export interface DbGroup {
  id: string;
  name: string;
  budget_minor: number;
  currency: Currency;
  draw_at: string;
  exchange_at: string;
  timezone: string;
  organizer_id: string;
  invite_code: string;
  member_ids: string[];
  exclusions: { id: string; user_ids: string[] }[];
  /** giver → recipient. Наружу никогда не отдаётся целиком. */
  assignments: Record<string, string> | null;
  gifts: Record<string, 'pending' | 'purchased' | 'received'>;
  conversations: DbConversation[];
}

export interface Db {
  version: number;
  users: DbUser[];
  groups: DbGroup[];
  wishlists: Record<string, DbWishlist>;
}

const KEY = 'hohoho.mock-db';
const VERSION = 1;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // без 0/O, 1/I/L
export const inviteCode = () =>
  Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');

const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

function seed(): Db {
  const users: DbUser[] = [
    {
      id: 'u1',
      email: 'aigerim@demo.kz',
      password: 'demo1234',
      full_name: 'Айгерим',
      avatar_ornament: 1,
      notification_channel: 'telegram',
    },
    {
      id: 'u2',
      email: 'boris@demo.kz',
      password: 'demo1234',
      full_name: 'Боря',
      avatar_ornament: 4,
      notification_channel: 'email',
    },
    {
      id: 'u3',
      email: 'vika@demo.kz',
      password: 'demo1234',
      full_name: 'Вика',
      avatar_ornament: 7,
      notification_channel: 'email',
    },
    {
      id: 'u4',
      email: 'gosha@demo.kz',
      password: 'demo1234',
      full_name: 'Гоша',
      avatar_ornament: null,
      notification_channel: 'email',
    },
  ];
  return {
    version: VERSION,
    users,
    groups: [
      {
        id: 'g1',
        name: 'Офис, 3 этаж',
        budget_minor: 1_000_000,
        currency: 'KZT',
        draw_at: days(3),
        exchange_at: days(9),
        timezone: 'Asia/Almaty',
        organizer_id: 'u1',
        invite_code: 'K7MQX4',
        member_ids: ['u1', 'u2', 'u3', 'u4'],
        exclusions: [],
        assignments: null,
        gifts: {},
        conversations: [],
      },
    ],
    wishlists: {
      'g1:u2': {
        items: [
          {
            id: 'w1',
            title: 'Настолка для двоих',
            comment: 'Что-нибудь вроде «Каркассона», но короче',
            url: 'https://kaspi.kz/shop/p/karkasson-100000/',
          },
          { id: 'w2', title: 'Хороший чай', comment: 'Пуэр или улун, без ароматизаторов', url: null },
        ],
        do_not_gift: 'свечи, носки с оленями',
        sizes: { clothing: 'L', shoes: '43', ring: null },
      },
      'g1:u3': {
        items: [{ id: 'w3', title: 'Скетчбук A5', comment: 'Плотная бумага, для маркеров', url: null }],
        do_not_gift: 'сладкое',
        sizes: { clothing: 'S', shoes: null, ring: null },
      },
    },
  };
}

let cache: Db | null = null;

export function db(): Db {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Db) : null;
    cache = parsed && parsed.version === VERSION ? parsed : seed();
  } catch {
    cache = seed();
  }
  return cache;
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* переполнение — мок продолжит работать в памяти */
  }
}

/** Другая вкладка изменила данные — перечитываем */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === KEY) cache = null;
  });
}

export function resetMockDb() {
  cache = seed();
  save();
}

export const emptyWishlist = (): DbWishlist => ({
  items: [],
  do_not_gift: '',
  sizes: { clothing: null, shoes: null, ring: null },
});
