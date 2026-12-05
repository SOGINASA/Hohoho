import { useTranslation } from '@/shared/lib/i18n';
import { useRef, useState, type PointerEvent } from 'react';
import { NavLink, matchPath, useLocation, useNavigate } from 'react-router';
import { cn } from '@/shared/lib/classnames';
import { haptics } from '@/shared/lib/haptics';
import { Icon, type IconName } from '@/shared/ui/icon';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  badge?: number;
}

const DRAG_THRESHOLD = 8;

function activeIndex(items: NavItem[], pathname: string) {
  return items.findIndex((item) => matchPath({ path: item.to, end: Boolean(item.end) }, pathname));
}

/**
 * Нижняя панель на телефоне в духе iOS 26: плавающая стеклянная капсула.
 * Выбранную вкладку подсвечивает «линза», которая перетекает между пунктами на пружине.
 * Линзу можно тащить пальцем по панели: она приподнимается, а при отпускании
 * встаёт на ближайшую вкладку. Обычное касание работает как обычная ссылка.
 */
export function MobileNavigation({ items, label }: { items: NavItem[]; label: string }) {
  const t = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const barRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ startX: number; id: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const current = activeIndex(items, pathname);
  const count = items.length;

  const metrics = () => {
    const bar = barRef.current!;
    const rect = bar.getBoundingClientRect();
    const inner = rect.width - 8; // p-1 с каждой стороны
    return { left: rect.left + 4, itemWidth: inner / count, inner };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    gesture.current = { startX: event.clientX, id: event.pointerId, moved: false };
    setPressed(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    if (!g.moved && Math.abs(event.clientX - g.startX) < DRAG_THRESHOLD) return;
    if (!g.moved) {
      g.moved = true;
      barRef.current?.setPointerCapture(event.pointerId);
    }
    const { left, itemWidth, inner } = metrics();
    const x = Math.min(Math.max(event.clientX - left - itemWidth / 2, 0), inner - itemWidth);
    setDragX(x);
  };

  const finish = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const g = gesture.current;
    gesture.current = null;
    setPressed(false);
    if (!g || !g.moved) return;
    suppressClick.current = true;
    const { itemWidth } = metrics();
    const target = Math.round((dragX ?? 0) / itemWidth);
    setDragX(null);
    if (barRef.current?.hasPointerCapture(event.pointerId))
      barRef.current.releasePointerCapture(event.pointerId);
    if (!cancelled && target !== current && items[target]) {
      haptics.selection();
      navigate(items[target].to);
    }
  };

  const dragging = dragX !== null;
  const lensVisible = current >= 0 || dragging;

  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-[var(--tabbar-gap)] z-30 px-4 lg:hidden">
      <div
        ref={barRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finish(event)}
        onPointerCancel={(event) => finish(event, true)}
        className="glass relative mx-auto flex h-[var(--tabbar-h)] max-w-[440px] touch-pan-y rounded-full p-1 select-none"
      >
        {/* Линза выбранной вкладки */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-1 bottom-1 left-1 rounded-full',
            'motion-reduce:transition-none',
            dragging
              ? 'bg-white/40 [box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.95),inset_0_-8px_14px_rgb(255_255_255/0.35),inset_0_2px_4px_rgb(42_35_32/0.08),0_10px_24px_-6px_rgb(42_35_32/0.35)] backdrop-blur-[2px] backdrop-saturate-150 transition-[scale,background-color,box-shadow] duration-200 night:bg-white/12'
              : 'bg-fill-strong [box-shadow:inset_0_1px_0_var(--glass-edge)] transition-[transform,scale,background-color,box-shadow,opacity] duration-[480ms] ease-[var(--ease-spring)]',
            !lensVisible && 'opacity-0',
          )}
          style={{
            width: `calc((100% - 8px) / ${count})`,
            transform: dragging ? `translateX(${dragX}px)` : `translateX(${Math.max(current, 0) * 100}%)`,
            scale: dragging ? '1.14 1.2' : pressed ? '1.04' : '1',
          }}
        />
        <ul className="relative flex w-full">
          {items.map((item, index) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                draggable={false}
                onClick={(event) => {
                  if (suppressClick.current) {
                    event.preventDefault();
                    suppressClick.current = false;
                    return;
                  }
                  if (index !== current) haptics.selection();
                }}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-full flex-col items-center justify-center gap-[3px] rounded-full text-[10.5px] leading-none font-semibold',
                    'transition-[color,transform] duration-200 active:scale-[0.92]',
                    isActive ? 'text-accent' : 'text-text/75',
                  )
                }
              >
                <span className="relative">
                  <Icon name={item.icon} size={24} />
                  {item.badge ? (
                    <span className="absolute -top-1.5 left-[15px] grid h-[18px] min-w-[18px] place-items-center rounded-full bg-cranberry px-1 text-[11px] leading-none font-semibold text-white tabular">
                      {item.badge}
                      <span className="sr-only"> {t('непрочитанных')}</span>
                    </span>
                  ) : null}
                </span>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
