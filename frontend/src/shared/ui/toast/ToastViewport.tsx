import { useTranslation } from '@/shared/lib/i18n';
import { useRef, type PointerEvent } from 'react';
import { cn } from '../../lib/classnames';
import { Icon } from '../icon';
import { useToastStore, type Toast } from './toast.store';

/** Галочка, которая рисуется штрихом, в зелёном кружке */
function SuccessMark() {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success text-white motion-safe:animate-[pop_420ms_var(--ease-spring)_both]">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden>
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="24"
          className="motion-safe:animate-[draw-stroke_380ms_160ms_var(--ease-out)_both]"
        />
      </svg>
    </span>
  );
}

function ToastItem({ item }: { item: Toast }) {
  const t = useTranslation();
  const dismiss = useToastStore((state) => state.dismiss);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const node = useRef<HTMLDivElement>(null);

  // Смахнуть вверх — убрать
  const onPointerDown = (event: PointerEvent) => {
    if ((event.target as HTMLElement).closest('button')) return;
    drag.current = { y: event.clientY, dy: 0 };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current || !node.current) return;
    const dy = Math.min(0, event.clientY - drag.current.y) || (event.clientY - drag.current.y) * 0.15;
    drag.current.dy = dy;
    node.current.style.transform = `translateY(${dy}px)`;
    node.current.style.transition = 'none';
  };
  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current || !node.current) return;
    node.current.style.transition = '';
    node.current.style.transform = '';
    if (current.dy < -28) dismiss(item.id);
  };

  return (
    <div
      ref={node}
      role={item.tone === 'danger' ? 'alert' : 'status'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={cn(
        'glass pointer-events-auto flex w-fit max-w-[min(26rem,100%)] touch-none items-center gap-3 rounded-full py-2 pr-2 pl-2.5 text-text shadow-lifted transition-transform duration-200 select-none',
        item.leaving
          ? 'motion-safe:animate-[toast-out_260ms_var(--ease-out)_both]'
          : 'motion-safe:animate-[toast-in_520ms_var(--ease-spring)_both]',
      )}
    >
      {item.tone === 'success' && <SuccessMark />}
      {item.tone === 'danger' && (
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-danger text-white motion-safe:animate-[pop_420ms_var(--ease-spring)_both]">
          <Icon name="alert" size={16} />
        </span>
      )}
      {item.tone === 'neutral' && (
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fill text-accent">
          <Icon name="bell" size={16} />
        </span>
      )}
      <span className="min-w-0 flex-1 py-1 text-[15px] leading-5 font-medium">{item.text}</span>
      {item.action ? (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            dismiss(item.id);
          }}
          className="press shrink-0 rounded-full bg-accent-fill px-3.5 py-1.5 text-[15px] font-semibold text-on-accent"
        >
          {item.action.label}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => dismiss(item.id)}
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-fill"
        >
          <Icon name="close" size={16} label={t('Скрыть')} />
        </button>
      )}
    </div>
  );
}

/** Уведомления выезжают сверху, как баннеры iOS: не перекрывают поле ввода и нижнюю панель */
export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),10px)] z-[60] flex flex-col items-center gap-2 px-3"
    >
      {toasts.map((item) => (
        <ToastItem key={item.id} item={item} />
      ))}
    </div>
  );
}
