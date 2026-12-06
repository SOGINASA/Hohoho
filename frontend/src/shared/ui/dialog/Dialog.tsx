import { useTranslation } from '@/shared/lib/i18n';
import { useEffect, useId, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { cn } from '../../lib/classnames';
import { Icon } from '../icon';

interface Props {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Шторка полностью уехала: удобно, чтобы перейти на другой экран без рывка */
  onClosed?: () => void;
}

const CLOSE_MS = 320;
/** Насколько нужно стянуть шторку вниз или как быстро смахнуть, чтобы она закрылась */
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 0.55; // px/мс

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Прокрутка страницы заблокирована, пока в документе есть открытая шторка.
 * Считаем по DOM, а не счётчиком: счётчик сбивается, если шторку убрали со страницы на полпути.
 */
function syncPageLock() {
  const anyOpen = Boolean(document.querySelector('dialog.sheet[open]'));
  document.documentElement.toggleAttribute('data-sheet-open', anyOpen);
}

/** Высота экранной клавиатуры iOS/Android: на неё поднимаем шторку, чтобы поле не пряталось */
function useKeyboardInset(active: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = ref.current;
    if (!active || !viewport || !element) return;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      element.style.setProperty('--kb', `${Math.round(inset)}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      element.style.removeProperty('--kb');
    };
  }, [active, ref]);
}

/**
 * Шторка на нативном <dialog> с showModal(): фокус удерживается внутри, Escape закрывает,
 * после закрытия фокус возвращается туда, откуда открыли.
 * На телефоне выезжает снизу и закрывается свайпом вниз за «ручку» или заголовок, на десктопе — по центру.
 */
export function Dialog({ open, onClose, title, description, children, footer, className, onClosed }: Props) {
  const t = useTranslation();
  const closedRef = useRef(onClosed);
  useEffect(() => {
    closedRef.current = onClosed;
  });
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const drag = useRef<{ y: number; time: number; dy: number } | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  useKeyboardInset(open, ref);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      // Эффект может выполниться повторно (StrictMode в dev): открываем только один раз,
      // а подъём шторки планируем каждый раз — иначе она останется невидимой, но будет ловить касания
      if (!dialog.open) {
        returnFocus.current = document.activeElement as HTMLElement | null;
        dialog.style.removeProperty('--sheet-drag');
        dialog.dataset.state = 'closed';
        dialog.showModal();
      }
      syncPageLock();
      let inner = 0;
      // Через кадр: браузер уже нарисовал шторку внизу и теперь плавно поднимет её
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => {
          dialog.dataset.state = 'open';
        });
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    if (!dialog.open) return;
    dialog.dataset.state = 'closed';
    const finish = () => {
      dialog.close();
      syncPageLock();
      returnFocus.current?.focus();
      closedRef.current?.();
    };
    if (reducedMotion() || import.meta.env.MODE === 'test') {
      finish();
      return;
    }
    const timer = setTimeout(finish, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  // Шторку убрали со страницы (переход на другой экран): после удаления из DOM пересчитываем блокировку
  useEffect(() => () => void setTimeout(syncPageLock, 0), []);

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' || window.innerWidth >= 640) return;
    if ((event.target as HTMLElement).closest('button')) return;
    drag.current = { y: event.clientY, time: event.timeStamp, dy: 0 };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    ref.current?.setAttribute('data-dragging', 'true');
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current || !ref.current) return;
    const raw = event.clientY - drag.current.y;
    // Вверх тянется с сопротивлением, как резинка
    const dy = raw > 0 ? raw : raw * 0.2;
    drag.current.dy = dy;
    ref.current.style.setProperty('--sheet-drag', `${dy}px`);
  };
  const onPointerUp = (event: PointerEvent) => {
    const current = drag.current;
    drag.current = null;
    const dialog = ref.current;
    if (!current || !dialog) return;
    dialog.removeAttribute('data-dragging');
    const velocity = current.dy / Math.max(1, event.timeStamp - current.time);
    if (current.dy > DISMISS_DISTANCE || (current.dy > 24 && velocity > DISMISS_VELOCITY)) {
      // Уезжает вниз из той точки, где отпустили, а не прыгает обратно
      dialog.style.removeProperty('--sheet-drag');
      onClose();
    } else {
      dialog.style.setProperty('--sheet-drag', '0px');
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        'sheet',
        // Телефон: лист iOS 26 — отступ от краёв, крупное скругление, «ручка» сверху; над клавиатурой
        'mx-2 mt-auto mb-[calc(max(8px,env(safe-area-inset-bottom))+var(--kb,0px))] w-[calc(100%-16px)] max-w-none rounded-[var(--radius-sheet)] bg-raised p-0 text-text shadow-lifted',
        'sm:m-auto sm:w-full sm:max-w-lg sm:rounded-[28px]',
        className,
      )}
    >
      <div className="flex max-h-[calc(88dvh-var(--kb,0px))] flex-col">
        <div
          className="shrink-0 touch-none select-none sm:touch-auto sm:select-auto"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span
            aria-hidden
            className="mx-auto mt-2 block h-[5px] w-9 rounded-full bg-fill-strong sm:hidden"
          />
          <div className="flex items-start gap-3 px-5 pt-3 pb-2 sm:px-6 sm:pt-5">
            <div className="flex-1">
              <h2 id={titleId} className="text-[22px] leading-7">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-1 text-muted">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="group -mt-1.5 -mr-2.5 grid size-11 shrink-0 place-items-center rounded-full"
            >
              {/* Видимый кружок 30 px, зона касания 44 px */}
              <span className="grid size-[30px] place-items-center rounded-full bg-fill text-muted transition-transform group-hover:bg-fill-strong group-active:scale-90">
                <Icon name="close" size={16} label={t('Закрыть')} />
              </span>
            </button>
          </div>
        </div>
        {children && <div className="overflow-y-auto overscroll-contain px-5 py-2 sm:px-6">{children}</div>}
        {footer && (
          <div className="flex flex-col-reverse gap-2 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
