import { useTranslation } from '@/shared/lib/i18n';
import { formatInviteCode } from '@/entities/group';

/** Код как отрывной билет с перфорацией */
export function InviteTicket({ code }: { code: string }) {
  const t = useTranslation();
  return (
    <div className="drop-shadow-[0_6px_8px_rgb(42_35_32/0.16)]">
      <div className="perforated flex items-center justify-between gap-4 rounded-[var(--radius-card)] bg-raised px-8 py-5">
        <div>
          <p className="caps text-muted">{t('код приглашения')}</p>
          <p className="mt-1 font-display text-4xl font-semibold tracking-[0.12em] text-heading tabular">
            {formatInviteCode(code)}
          </p>
        </div>
        <svg
          viewBox="0 0 24 24"
          className="size-10 text-decor"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        >
          <path d="M5 17.5c0-5.2 3.1-9.5 7-9.5s7 4.3 7 9.5" />
          <path d="M4 17.5h16v2.2c0 .4-.3.8-.8.8H4.8c-.5 0-.8-.4-.8-.8z" />
          <circle cx="12" cy="5.2" r="2" />
        </svg>
      </div>
    </div>
  );
}
