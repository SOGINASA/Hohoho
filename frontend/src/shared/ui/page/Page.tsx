import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../../lib/classnames';
import { usePageChrome } from './page-chrome';

/** Колонка контента: до 720 px, поля 16/24/32 px */
export function PageContainer({
  children,
  className,
  wide,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        // Экран появляется мягко; fill-mode backwards — после анимации transform не остаётся
        'mx-auto w-full px-4 pt-4 pb-8 sm:px-6 lg:px-8 lg:py-10 motion-safe:animate-[page-in_360ms_var(--ease-out)_backwards]',
        wide ? 'max-w-5xl' : 'max-w-3xl',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Крупный заголовок экрана, как Large Title в iOS. Когда он уезжает под край,
 * на телефоне сверху проявляется компактная стеклянная полоса с тем же названием.
 * Внутри группы полосу не рисуем: там уже есть своя шапка.
 */
export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  eyebrow?: ReactNode;
}) {
  const { hasNavBar } = usePageChrome();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const node = titleRef.current;
    if (hasNavBar || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setCollapsed(entry ? !entry.isIntersecting : false),
      {
        rootMargin: '-44px 0px 0px 0px',
      },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNavBar]);

  return (
    <>
      {!hasNavBar && (
        <div
          aria-hidden
          className={cn(
            'glass pt-safe fixed inset-x-0 top-0 z-30 transition-opacity duration-200 lg:hidden',
            '[box-shadow:inset_0_-0.5px_0_var(--separator)]',
            collapsed ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <p className="truncate px-12 py-3 text-center text-[17px] font-semibold text-text">{title}</p>
        </div>
      )}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-[13px] font-medium text-muted">{eyebrow}</p>}
          <h1
            ref={titleRef}
            className="text-[34px] leading-[41px] tracking-[-0.01em] break-words lg:text-[36px] lg:leading-[44px]"
          >
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-[60ch] text-[15px] leading-[22px] text-muted">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </>
  );
}

/** Секция экрана: заголовок, под ним содержимое. Между секциями — заметный воздух. */
export function Section({
  title,
  children,
  className,
  action,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      {(title || action) && (
        <div className="flex items-end justify-between gap-3 px-1">
          {title && <h2 className="text-[22px] leading-7">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
