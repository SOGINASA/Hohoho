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
  /** Привязанный Telegram (для уведомлений и входа из Mini App) */
  telegram_id?: string | null;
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

export interface DbWishlistItem {
  id: string;
  title: string;
  comment: string;
  url: string | null;
  image_url?: string | null;
  price_minor?: number | null;
  currency?: Currency | null;
}

export interface DbThanks {
  text: string;
  photo_url: string | null;
  sent_at: string;
}

export interface DbWishlist {
  items: DbWishlistItem[];
  do_not_gift: string;
  interests?: string;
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
  /** Пары открыты всем участникам (после дня вручения, по решению организатора) */
  revealed?: boolean;
  /** Кто проголосовал «за» раскрытие */
  reveal_votes?: string[];
  /** Спасибо Санте: ключ — получатель */
  thanks?: Record<string, DbThanks>;
}

export interface Db {
  version: number;
  users: DbUser[];
  groups: DbGroup[];
  wishlists: Record<string, DbWishlist>;
  /** Центр уведомлений: какие события человек уже видел */
  notifications_seen?: Record<string, number[]>;
}

const KEY = 'hohoho.mock-db';
const VERSION = 2;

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
      telegram_id: '100001',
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
      {
        // Вторая группа: жеребьёвка была, день вручения уже сегодня — можно раскрывать пары
        id: 'g2',
        name: 'Семья',
        budget_minor: 2_000_000,
        currency: 'KZT',
        draw_at: days(-12),
        exchange_at: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        timezone: 'Asia/Almaty',
        organizer_id: 'u1',
        invite_code: 'F4MLY8',
        member_ids: ['u1', 'u2', 'u3'],
        exclusions: [],
        assignments: { u1: 'u2', u2: 'u3', u3: 'u1' },
        gifts: { u1: 'received', u2: 'purchased', u3: 'received' },
        conversations: [
          {
            id: 'c-g2-1',
            giver_id: 'u1',
            recipient_id: 'u2',
            mitten: 3,
            messages: [],
            read_at: { giver: null, recipient: null },
          },
          {
            id: 'c-g2-2',
            giver_id: 'u2',
            recipient_id: 'u3',
            mitten: 5,
            messages: [],
            read_at: { giver: null, recipient: null },
          },
          {
            id: 'c-g2-3',
            giver_id: 'u3',
            recipient_id: 'u1',
            mitten: 1,
            messages: [],
            read_at: { giver: null, recipient: null },
          },
        ],
        revealed: false,
        reveal_votes: ['u2'],
        thanks: {
          u2: {
            text: 'Настолка — огонь, уже сыграли три партии. Спасибо!',
            photo_url: null,
            sent_at: new Date(Date.now() - 3_600_000).toISOString(),
          },
        },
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
        interests: 'настолки, походы, чай',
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
  interests: '',
  sizes: { clothing: null, shoes: null, ring: null },
});
