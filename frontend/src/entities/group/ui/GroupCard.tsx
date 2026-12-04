import { Link } from 'react-router';
import { daysUntil } from '@/shared/lib/date';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/lib/classnames';
import type { Group } from '../model/group.types';
import { GroupBudget } from './GroupBudget';
import { GroupPhaseBadge } from './GroupPhaseBadge';

/** Карточка-билет: слева содержимое, справа отрывной корешок с днями до вручения */
export function GroupCard({ group, to }: { group: Group; to: string }) {
  const days = daysUntil(group.exchangeAt, group.timezone);
  const archived = group.phase === 'archived';
  return (
    <Link
      to={to}
      className={cn(
        'block rounded-[var(--radius-ticket)] drop-shadow-[0_6px_8px_rgb(42_35_32/0.16)] transition-transform duration-200 hover:-translate-y-0.5',
        archived && 'opacity-70 saturate-50',
      )}
    >
      {/* Маска перфорации обрезала бы box-shadow, поэтому тень — drop-shadow снаружи */}
      <div className="perforated flex overflow-hidden rounded-[var(--radius-ticket)] bg-raised">
        <div className="flex min-w-0 flex-1 flex-col gap-2 py-4 pr-3 pl-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <GroupPhaseBadge phase={group.phase} />
            {group.isOrganizer && <span className="caps text-muted">организатор</span>}
          </div>
          <h3 className="truncate text-[22px] leading-7" title={group.name}>
            {group.name}
          </h3>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <GroupBudget budget={group.budget} />
            <span>{plural(group.memberCount, ['участник', 'участника', 'участников'])}</span>
          </p>
        </div>
        <div className="flex w-24 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-line px-2 pr-4 text-center">
          {days > 0 ? (
            <>
              <span className="font-display text-[32px] leading-none font-semibold text-heading tabular">
                {days}
              </span>
              <span className="mt-1 text-xs leading-tight text-muted">
                {plural(days, ['день', 'дня', 'дней'], false)} до вручения
              </span>
            </>
          ) : days === 0 ? (
            <span className="font-display text-lg leading-tight font-semibold text-accent">Сегодня!</span>
          ) : (
            <span className="text-xs text-muted">Вручили</span>
          )}
        </div>
      </div>
    </Link>
  );
}
