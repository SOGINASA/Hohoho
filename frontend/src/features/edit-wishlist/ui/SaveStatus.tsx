import { useTranslation } from '@/shared/lib/i18n';
import type { ReactNode } from 'react';
import { Spinner } from '@/shared/ui/spinner';

/** Подпись под полем с автосохранением: «сохраняю…» со спиннером, потом зелёная галочка, которая рисуется */
export function SaveStatus({ pending, saved, idle }: { pending: boolean; saved: boolean; idle?: ReactNode }) {
  const t = useTranslation();
  if (pending)
    return (
      <span className="inline-flex items-center gap-1.5">
        <Spinner className="scale-75" /> {t('сохраняю…')}
      </span>
    );
  if (saved)
    return (
      <span className="inline-flex items-center gap-1 font-medium text-success motion-safe:animate-[pop_360ms_var(--ease-spring)_both]">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="24"
            className="motion-safe:animate-[draw-stroke_340ms_120ms_var(--ease-out)_both]"
          />
        </svg>
        {t('Сохранено')}
      </span>
    );
  return idle ?? null;
}
