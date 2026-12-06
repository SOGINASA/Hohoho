import { getIntlLocale, getLocale, t } from '../i18n';

const DAY = 24 * 60 * 60 * 1000;

/** Время группы по умолчанию: в Казахстане с 2024 года единый UTC+5. */
export const DEFAULT_TIMEZONE = 'Asia/Almaty';

const dayKey = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    date,
  );

/** Целых календарных дней от `now` до `iso` в часовом поясе группы. */
export function daysUntil(iso: string, timeZone = DEFAULT_TIMEZONE, now = new Date()): number {
  const target = Date.parse(dayKey(new Date(iso), timeZone));
  const today = Date.parse(dayKey(now, timeZone));
  return Math.round((target - today) / DAY);
}

/** «25 декабря, чт» */
export function formatDate(iso: string, timeZone = DEFAULT_TIMEZONE): string {
  const date = new Date(iso);
  const dayMonth = new Intl.DateTimeFormat(getIntlLocale(), {
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(date);
  const weekday = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short', timeZone }).format(date);
  return `${dayMonth}, ${weekday}`;
}

/** «сегодня», «завтра», «в субботу» в пределах недели, дальше — «25 декабря, чт» */
export function formatDateHuman(iso: string, timeZone = DEFAULT_TIMEZONE, now = new Date()): string {
  const days = daysUntil(iso, timeZone, now);
  if (days === 0) return t('сегодня');
  if (days === 1) return t('завтра');
  if (days === -1) return t('вчера');
  if (days > 1 && days < 7) {
    const weekday = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', timeZone }).format(
      new Date(iso),
    );
    if (getLocale() === 'kk') return `${weekday} күні`;
    const preposition = weekday === 'вторник' ? 'во' : 'в';
    const accusative = weekday.replace(/а$/, 'у'); // среда → среду, пятница → пятницу, суббота → субботу
    return `${preposition} ${accusative}`;
  }
  return formatDate(iso, timeZone);
}

/** «21:40» */
export function formatTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(getIntlLocale(), { hour: '2-digit', minute: '2-digit', timeZone }).format(
    new Date(iso),
  );
}

/** Значение для <input type="date"> из ISO и обратно, в часовом поясе группы. */
export const toDateInput = (iso: string, timeZone = DEFAULT_TIMEZONE) => dayKey(new Date(iso), timeZone);

/** Полдень выбранного дня по времени группы (UTC+5) — чтобы дата не уезжала на соседний день. */
export const fromDateInput = (value: string) => new Date(`${value}T12:00:00+05:00`).toISOString();
