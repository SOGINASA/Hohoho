import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/classnames';

export interface Segment {
  key: string;
  label: ReactNode;
  to?: string;
  onSelect?: () => void;
}

/**
 * Сегментированный переключатель iOS: серая дорожка, светлый «бегунок» плавно
 * переезжает к выбранному сегменту. Сегменты — ссылки или кнопки.
 */
export function SegmentedControl({
  segments,
  selected,
  label,
  className,
}: {
  segments: Segment[];
  selected: string;
  label: string;
  className?: string;
}) {
  const index = Math.max(
    0,
    segments.findIndex((segment) => segment.key === selected),
  );
  // Сегменты-ссылки — это навигация (aria-current), сегменты-кнопки — вкладки (role=tab)
  const asNav = segments.some((segment) => segment.to);
  const Wrapper = asNav ? 'nav' : 'div';
  return (
    <Wrapper
      role={asNav ? undefined : 'tablist'}
      aria-label={label}
      className={cn('relative flex rounded-full bg-fill p-[3px]', className)}
    >
      <span
        aria-hidden
        className="absolute top-[3px] bottom-[3px] left-[3px] rounded-full bg-raised shadow-[0_3px_8px_rgb(42_35_32/0.12),0_0_0_0.5px_rgb(42_35_32/0.04)] transition-transform duration-300 ease-[var(--ease-spring)] motion-reduce:transition-none"
        style={{ width: `calc((100% - 6px) / ${segments.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {segments.map((segment) => {
        const active = segment.key === selected;
        const cls = cn(
          'relative z-10 flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] transition-colors',
          active ? 'font-semibold text-text' : 'text-muted active:opacity-60',
        );
        return segment.to ? (
          <Link key={segment.key} to={segment.to} aria-current={active ? 'page' : undefined} className={cls}>
            {segment.label}
          </Link>
        ) : (
          <button
            key={segment.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={segment.onSelect}
            className={cls}
          >
            {segment.label}
          </button>
        );
      })}
    </Wrapper>
  );
}
