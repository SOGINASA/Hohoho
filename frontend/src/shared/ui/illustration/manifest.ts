/**
 * Картинки из дизайн-документа (раздел 14–15). Генерируются отдельно и кладутся в
 * src/shared/assets/illustrations/ (можно в подпапки) с именем из `file` + любое расширение
 * из webp/avif/png/jpg. Вариант @2x подхватывается автоматически, если он есть.
 * Пока файла нет, <Illustration> рисует заглушку с ID — её видно в dev-сборке.
 */
export interface IllustrationSpec {
  id: string;
  file: string;
  /** CSS aspect-ratio: резервирует место, чтобы при загрузке ничего не прыгало */
  ratio: string;
  note: string;
}

export const illustrations = {
  heroPortrait: {
    id: 'A01',
    file: 'ill-welcome-mobile',
    ratio: '4 / 5',
    note: 'Стол: шапка с бумажками, мандарины, подстаканник',
  },
  heroWide: {
    id: 'A01',
    file: 'ill-welcome-desktop',
    ratio: '16 / 9',
    note: 'Стол: шапка с бумажками, мандарины, подстаканник',
  },
  hat: { id: 'A02', file: 'ill-draw-hat', ratio: '1 / 1', note: 'Шапка с бумажками (прозрачный фон)' },
  hatBase: { id: 'A02', file: 'ill-draw-hat-base', ratio: '1 / 1', note: 'Шапка без верхней бумажки' },
  hatNote: { id: 'A02', file: 'ill-draw-note', ratio: '1 / 1', note: 'Сложенная бумажка' },
  hatShadow: { id: 'A02', file: 'ill-draw-shadow', ratio: '1 / 1', note: 'Мягкая тень под шапкой' },
  seal: { id: 'A05', file: 'ill-wax-seal-blank', ratio: '1 / 1', note: 'Сургучная печать' },
  emptyGroups: {
    id: 'A06-1',
    file: 'ill-empty-groups',
    ratio: '1 / 1',
    note: 'Мандариновая кожура спиралью',
  },
  emptyWishlist: {
    id: 'A06-2',
    file: 'ill-empty-wishlist',
    ratio: '1 / 1',
    note: 'Тетрадный лист и карандаш',
  },
  emptyChat: { id: 'A06-3', file: 'ill-empty-chat', ratio: '1 / 1', note: 'Пустая открытка и перо' },
  beforeDraw: { id: 'A06-4', file: 'ill-before-draw', ratio: '1 / 1', note: 'Закрытая коробка с биркой' },
  notFound: { id: 'A06-5', file: 'ill-not-found', ratio: '1 / 1', note: 'Морковка и угольки на снегу' },
  offline: {
    id: 'A06-6',
    file: 'ill-no-connection',
    ratio: '1 / 1',
    note: 'Гирлянда с перегоревшей лампочкой',
  },
  giftOpen: { id: 'A07', file: 'ill-gift-received', ratio: '1 / 1', note: 'Открытая коробка' },
  nightPortrait: { id: 'A13', file: 'ill-night-mobile', ratio: '4 / 5', note: 'Окно и ветка с игрушками ночью' },
  nightWide: { id: 'A13', file: 'ill-night-desktop', ratio: '16 / 9', note: 'Окно и ветка с игрушками ночью' },
} as const satisfies Record<string, IllustrationSpec>;

export type IllustrationName = keyof typeof illustrations;

const pad = (n: number) => String(n).padStart(2, '0');

/** A03: шесть варежек анонимного Санты */
export const mittenSpec = (n: number): IllustrationSpec => ({
  id: `A03-${n}`,
  file: `ill-mitten-${pad(n)}`,
  ratio: '1 / 1',
  note: 'Варежка',
});

/** A04: двенадцать ёлочных игрушек для аватаров */
export const ornamentSpec = (n: number): IllustrationSpec => ({
  id: `A04-${n}`,
  file: `ill-ornament-${pad(n)}`,
  ratio: '1 / 1',
  note: 'Ёлочная игрушка',
});

export const MITTEN_COUNT = 6;
export const ORNAMENT_COUNT = 12;

/** Цвета варежек из промпта A03 — для заглушки, пока картинок нет */
export const mittenColors = ['#1F3D2B', '#A8233A', '#E8742A', '#0F1B2D', '#C9A24A', '#CDBFA6'];
