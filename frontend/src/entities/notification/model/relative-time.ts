import { formatDate, formatTime } from '@/shared/lib/date';

/** «только что», «12 мин назад», «вчера в 18:40», «25 декабря, пт» */
export function relativeTime(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'только что';
  if (minutes < 60) return `${minutes} мин назад`;
  if (minutes < 60 * 6) return `${Math.floor(minutes / 60)} ч назад`;
  const today = new Date(now).toDateString();
  const yesterday = new Date(now - 86_400_000).toDateString();
  const day = new Date(iso).toDateString();
  if (day === today) return `сегодня в ${formatTime(iso)}`;
  if (day === yesterday) return `вчера в ${formatTime(iso)}`;
  return formatDate(iso);
}
