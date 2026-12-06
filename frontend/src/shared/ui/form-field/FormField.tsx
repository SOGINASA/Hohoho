import { useTranslation } from '@/shared/lib/i18n';
import { createContext, useContext, useId, type ReactNode } from 'react';
import { cn } from '../../lib/classnames';

interface FieldContext {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
}

const Context = createContext<FieldContext | null>(null);

/** Поля читают id и aria-describedby из ближайшего FormField */
export const useFormField = () => useContext(Context);

interface Props {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  /** Подпись можно спрятать визуально, но не удалить: она нужна скринридеру */
  hideLabel?: boolean;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormField({ label, hint, error, hideLabel, optional, className, children }: Props) {
  const t = useTranslation();
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <Context.Provider value={{ id, describedBy, invalid: Boolean(error) }}>
      <div className={cn('flex flex-col gap-1.5', className)}>
        <label htmlFor={id} className={cn('text-sm font-medium text-text', hideLabel && 'sr-only')}>
          {label}
          {optional && <span className="ml-1 font-normal text-muted">{t('— по желанию')}</span>}
        </label>
        {children}
        {hint && !error && (
          <p id={hintId} className="text-sm text-muted">
            {hint}
          </p>
        )}
        {error && (
          <p
            id={errorId}
            className="text-sm text-danger motion-safe:animate-[rise_220ms_var(--ease-out)]"
            role="alert"
          >
            {t(error)}
          </p>
        )}
      </div>
    </Context.Provider>
  );
}
