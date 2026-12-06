import { t as translate } from '@/shared/lib/i18n';
import { cn } from '../../lib/classnames';

interface Props {
  name: string;
  /** Раскрыть с анимацией (600 мс) — при первом показе после жеребьёвки */
  unfold?: boolean;
  caption?: string;
  className?: string;
}

/**
 * Фирменная деталь: бумажка из шапки. Почти острые углы, сгиб посередине,
 * имя почерком Caveat. При раскрытии верхняя половина переворачивается по сгибу.
 */
export function PaperNote({ name, unfold, caption = translate('ты даришь'), className }: Props) {
  return (
    <div
      className={cn('relative mx-auto w-full max-w-xs [perspective:600px]', className)}
      style={{ transform: 'rotate(-1.2deg)' }}
    >
      <div className="relative rounded-[var(--radius-paper)] bg-raised shadow-lifted">
        <div
          className={cn(
            'origin-bottom border-b border-dashed border-line px-6 pt-5 pb-3',
            unfold &&
              'motion-safe:animate-[unfold-top_600ms_var(--ease-unfold)_both] [backface-visibility:hidden]',
          )}
        >
          <p className="caps text-muted">{caption}</p>
        </div>
        <div className="px-6 pt-2 pb-6">
          <p className="font-hand text-[40px] leading-[44px] font-semibold break-words text-text">{name}</p>
        </div>
      </div>
    </div>
  );
}
