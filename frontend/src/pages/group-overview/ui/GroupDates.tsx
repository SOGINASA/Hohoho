import type { Group } from '@/entities/group';
import { daysUntil, formatDate, formatDateHuman } from '@/shared/lib/date';
import { plural } from '@/shared/lib/plural';
import { Icon } from '@/shared/ui/icon';

/** Счётчик как листок отрывного календаря: крупная цифра Lora, в день вручения — «Сегодня!» */
export function GroupDates({ group }: { group: Group }) {
  const days = daysUntil(group.exchangeAt, group.timezone);
  const drawn = group.phase !== 'gathering';

  return (
    <div className="flex items-stretch gap-4 rounded-[var(--radius-card)] bg-raised p-3 shadow-card">
      <div
        className="flex w-[104px] shrink-0 flex-col overflow-hidden rounded-[10px] bg-surface text-center shadow-paper"
        aria-hidden={days < 0}
      >
        <div className="flex h-3 items-center justify-center gap-3 bg-cranberry">
          <span className="size-1.5 rounded-full bg-paper/80" />
          <span className="size-1.5 rounded-full bg-paper/80" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-2 py-3">
          {days > 0 ? (
            <>
              <span className="font-display text-5xl leading-none font-semibold text-heading tabular">
                {days}
              </span>
              <span className="mt-1 text-xs leading-tight text-muted">
                {plural(days, ['день', 'дня', 'дней'], false)} до вручения
              </span>
            </>
          ) : days === 0 ? (
            <span className="font-display text-2xl font-semibold text-accent">Сегодня!</span>
          ) : (
            <span className="text-sm text-muted">Вручили</span>
          )}
        </div>
      </div>
      {/* Две строки как в iOS: серая подпись сверху, значение крупнее */}
      <dl className="flex min-w-0 flex-1 flex-col justify-center">
        <div className="flex items-center gap-3 py-2">
          <Icon name="hat" size={20} className="shrink-0 text-muted" />
          <div className="min-w-0">
            <dt className="text-[13px] leading-4 text-muted">Жеребьёвка</dt>
            <dd className="text-[16px] leading-[22px] font-semibold">
              {drawn ? 'прошла' : formatDateHuman(group.drawAt, group.timezone)}
            </dd>
          </div>
        </div>
        <div className="ml-8 h-px origin-top scale-y-50 bg-separator" />
        <div className="flex items-center gap-3 py-2">
          <Icon name="calendar" size={20} className="shrink-0 text-muted" />
          <div className="min-w-0">
            <dt className="text-[13px] leading-4 text-muted">Вручение</dt>
            <dd className="text-[16px] leading-[22px] font-semibold">
              {formatDate(group.exchangeAt, group.timezone)}
            </dd>
          </div>
        </div>
        {group.timezone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
          <p className="ml-8 text-xs text-muted">по времени группы</p>
        )}
      </dl>
    </div>
  );
}
