import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { cn } from '@/shared/lib/classnames';
import { Button } from '@/shared/ui/button';
import { findIllustration, illustrations } from '@/shared/ui/illustration';

/**
 * Первый вход на экран получателя: конверт с сургучом (раздел 7, п. 21).
 * Конверт — CSS, печать — картинка A05 с тиснением варежки поверх. Пока A05 нет — рисуем печать кодом.
 */
export function Envelope({ onOpen }: { onOpen: () => void }) {
  const t = useTranslation();
  const [opening, setOpening] = useState(false);
  const seal = findIllustration(illustrations.seal.file);

  const open = () => {
    setOpening(true);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(onOpen, reduced ? 0 : 450);
  };

  return (
    <div className="flex flex-col items-center gap-6 py-6">
      <div className="relative aspect-[3/2] w-full max-w-sm" style={{ transform: 'rotate(-1deg)' }}>
        <div className="absolute inset-0 rounded-[var(--radius-card)] bg-raised shadow-lifted" />
        {/* клапан конверта */}
        <div
          className={cn(
            'absolute inset-x-0 top-0 h-[58%] origin-top transition-transform duration-500 [transform-style:preserve-3d]',
            opening && '[transform:perspective(700px)_rotateX(180deg)]',
          )}
        >
          <svg
            viewBox="0 0 300 116"
            preserveAspectRatio="none"
            className="size-full drop-shadow-[0_2px_2px_rgb(42_35_32/0.12)]"
            aria-hidden
          >
            <path
              d="M0 0 H300 L150 116 Z"
              fill="var(--surface-raised)"
              stroke="var(--border)"
              strokeWidth="1"
            />
          </svg>
        </div>
        <div
          className={cn(
            'absolute top-[58%] left-1/2 size-20 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300',
            opening && 'opacity-0',
          )}
        >
          {seal ? (
            <img src={seal.src} alt="" className="size-full object-contain" />
          ) : (
            <svg viewBox="0 0 80 80" className="size-full" aria-hidden>
              <path
                d="M40 4c8 3 14 1 20 7s5 13 10 19 7 13 3 20-10 9-13 16-11 10-20 10-15-6-22-10S4 56 5 47s-2-16 4-22 9-13 17-17 6-7 14-4z"
                fill="var(--cranberry)"
              />
              <circle cx="40" cy="40" r="22" fill="none" stroke="rgb(0 0 0 / .18)" strokeWidth="2" />
              <path
                d="M34 52V39c0-5 3-9 7-9s7 4 7 8.5V52z M34 43c-2-2-4.5-1.5-4.4.5.1 2 2 3.6 4.4 4.4"
                fill="rgb(0 0 0 / .22)"
              />
            </svg>
          )}
        </div>
      </div>
      <div className="text-center">
        <p className="font-display text-xl font-semibold text-heading">{t('Бумажка вытянута')}</p>
        <p className="text-muted">{t('Внутри имя того, кому ты даришь. Кроме тебя его не знает никто.')}</p>
      </div>
      <Button onClick={open} disabled={opening}>
        {t('Вскрыть')}
      </Button>
    </div>
  );
}
