import { useTranslation } from '@/shared/lib/i18n';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { daysUntil } from '@/shared/lib/date';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/lib/classnames';
import type { Group } from '../model/group.types';
import { GroupBudget } from './GroupBudget';
import { GroupPhaseBadge } from './GroupPhaseBadge';

/**
 * Карточка-билет: слева содержимое, справа отрывной корешок с днями до вручения.
 * Ссылка растянута на всю карточку через ::after, поэтому кнопка в action не вложена в ссылку.
 */
export function GroupCard({ group, to, action }: { group: Group; to: string; action?: ReactNode }) {
  const t = useTranslation();
  const days = daysUntil(group.exchangeAt, group.timezone);
  const archived = group.phase === 'archived';
  return (
    <div
      className={cn(
        'relative rounded-[var(--radius-ticket)] drop-shadow-[0_6px_8px_rgb(42_35_32/0.16)] transition-transform duration-200 hover:-translate-y-0.5',
        'has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-[var(--focus)]',
        archived && 'opacity-70 saturate-50',
      )}
    >
      {/* Маска перфорации обрезала бы box-shadow, поэтому тень — drop-shadow снаружи */}
      <div className="perforated flex overflow-hidden rounded-[var(--radius-ticket)] bg-raised">
        <div className="flex min-w-0 flex-1 flex-col gap-2 py-4 pr-3 pl-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <GroupPhaseBadge phase={group.phase} />
            {group.isOrganizer && <span className="caps text-muted">{t('организатор')}</span>}
          </div>
          <h3 className="truncate text-[22px] leading-7" title={group.name}>
            <Link to={to} className="outline-none after:absolute after:inset-0 after:content-['']">
              {group.name}
            </Link>
          </h3>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <GroupBudget budget={group.budget} />
            <span>{plural(group.memberCount, [t('участник'), t('участника'), t('участников')])}</span>
          </p>
          {action && <div className="relative z-10 -mb-1 flex">{action}</div>}
        </div>
        <div className="flex w-24 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-line px-2 pr-4 text-center">
          {days > 0 ? (
            <>
              <span className="font-display text-[32px] leading-none font-semibold text-heading tabular">
                {days}
              </span>
              <span className="mt-1 text-xs leading-tight text-muted">
                {plural(days, [t('день'), t('дня'), t('дней')], false)} {t('до вручения')}
              </span>
            </>
          ) : days === 0 ? (
            <span className="font-display text-lg leading-tight font-semibold text-accent">
              {t('Сегодня!')}
            </span>
          ) : (
            <span className="text-xs text-muted">{t('Вручили')}</span>
          )}
        </div>
      </div>
    </div>
  );
}
