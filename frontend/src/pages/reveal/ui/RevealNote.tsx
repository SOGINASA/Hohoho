import { useTranslation } from '@/shared/lib/i18n';
import { GiftStatusBadge } from '@/entities/gift';
import { ThanksNote, type RevealPair } from '@/entities/reveal';
import { cn } from '@/shared/lib/classnames';
import { Avatar } from '@/shared/ui/avatar';

interface Props {
  pair: RevealPair;
  index: number;
  open: boolean;
  onOpen: () => void;
}

/**
 * Бумажка из шапки: сверху — кто был Сантой, по сгибу — для кого.
 * Пока сложена, вместо имени точки; нажатие раскрывает её раньше очереди.
 */
export function RevealNote({ pair, index, open, onOpen }: Props) {
  const t = useTranslation();
  const tilt = index % 2 === 0 ? -0.8 : 0.9;
  return (
    <li className="[perspective:700px]" style={{ transform: `rotate(${tilt}deg)` }}>
      <article
        aria-label={
          open
            ? t('{0} — Санта для {1}', pair.giver.name, pair.recipient.name)
            : t('Бумажка {0}, сложена', index + 1)
        }
        className="rounded-[var(--radius-paper)] bg-raised shadow-card"
      >
        <header className="flex items-center gap-3 border-b border-dashed border-line px-5 pt-4 pb-3">
          <Avatar
            name={pair.giver.name}
            ornament={pair.giver.avatarOrnament}
            src={pair.giver.avatarUrl}
            size="sm"
          />
          <p className="min-w-0 flex-1 text-[15px] leading-5">
            <b className="font-semibold">{pair.giver.name}</b>
            <span className="text-muted"> {t('— Санта для')}</span>
          </p>
        </header>
        {open ? (
          <div className="flex flex-col gap-3 px-5 pt-2 pb-5">
            <div className="origin-top motion-safe:animate-[unfold-top_600ms_var(--ease-unfold)_both]">
              <p className="font-hand text-[36px] leading-10 font-semibold break-words">
                {pair.recipient.name}
              </p>
            </div>
            <div className="motion-safe:animate-[rise_.4s_.35s_ease-out_both]">
              <GiftStatusBadge direction="outgoing" status={pair.giftStatus} />
            </div>
            {pair.thanks && (
              <ThanksNote thanks={pair.thanks} className="motion-safe:animate-[rise_.4s_.5s_ease-out_both]" />
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className={cn(
              'press flex w-full items-center justify-between gap-3 px-5 pt-3 pb-5 text-left',
              'rounded-b-[var(--radius-paper)]',
            )}
          >
            <span aria-hidden className="font-hand text-[36px] leading-10 tracking-[0.3em] text-muted/50">
              · · ·
            </span>
            <span className="text-[15px] font-medium text-accent">{t('Развернуть')}</span>
          </button>
        )}
      </article>
    </li>
  );
}
