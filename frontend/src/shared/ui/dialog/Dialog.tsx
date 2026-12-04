import { useEffect, useId, useRef, type ReactNode } from 'react';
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
}

/**
 * Нативный <dialog> с showModal(): фокус удерживается внутри, Escape закрывает.
 * На телефоне выезжает листом снизу, на десктопе — по центру.
 * После закрытия фокус возвращается туда, откуда диалог открыли.
 */
export function Dialog({ open, onClose, title, description, children, footer, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      returnFocus.current?.focus();
    }
  }, [open]);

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
        // Телефон: лист iOS 26 — отступ от краёв, крупное скругление, «ручка» сверху
        'mx-2 mt-auto mb-[max(8px,env(safe-area-inset-bottom))] w-[calc(100%-16px)] max-w-none rounded-[var(--radius-sheet)] bg-raised p-0 text-text shadow-lifted',
        'backdrop:bg-[rgb(15_27_45/0.32)] backdrop:backdrop-blur-[2px]',
        'sm:m-auto sm:w-full sm:max-w-lg sm:rounded-[28px]',
        'open:motion-safe:animate-[rise_280ms_var(--ease-out)]',
        className,
      )}
    >
      <div className="flex max-h-[85dvh] flex-col">
        <span
          aria-hidden
          className="mx-auto mt-2 h-[5px] w-9 shrink-0 rounded-full bg-fill-strong sm:hidden"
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
            <span className="grid size-[30px] place-items-center rounded-full bg-fill text-muted group-hover:bg-fill-strong group-active:opacity-60">
              <Icon name="close" size={16} label="Закрыть" />
            </span>
          </button>
        </div>
        {children && <div className="overflow-y-auto px-5 py-2 sm:px-6">{children}</div>}
        {footer && (
          <div className="flex flex-col-reverse gap-2 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
