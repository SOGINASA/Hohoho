import { t as translate } from '@/shared/lib/i18n';
import { formatDate, formatTime } from '@/shared/lib/date';

/** «только что», «12 мин назад», «вчера в 18:40», «25 декабря, пт» */
export function relativeTime(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return translate('только что');
  if (minutes < 60) return translate('{0} мин назад', minutes);
  if (minutes < 60 * 6) return translate('{0} ч назад', Math.floor(minutes / 60));
  const today = new Date(now).toDateString();
  const yesterday = new Date(now - 86_400_000).toDateString();
  const day = new Date(iso).toDateString();
  if (day === today) return translate('сегодня в {0}', formatTime(iso));
  if (day === yesterday) return translate('вчера в {0}', formatTime(iso));
  return formatDate(iso);
}
