import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/classnames';
import { useFormField } from '../form-field';

export const fieldClass =
  // Поле с заливкой как в iOS; тонкая рамка остаётся, чтобы поле читалось и на белой карточке
  'w-full rounded-[var(--radius-control)] border border-[color-mix(in_srgb,var(--border-control)_45%,transparent)] bg-raised px-4 text-[17px] text-text ' +
  'placeholder:text-muted/80 transition-[border-color,box-shadow] duration-150 ' +
  'focus:border-accent focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--focus)_25%,transparent)] ' +
  'aria-[invalid=true]:border-danger disabled:opacity-60';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  const field = useFormField();
  return (
    <input
      ref={ref}
      id={field?.id}
      aria-describedby={field?.describedBy}
      aria-invalid={field?.invalid || undefined}
      className={cn(fieldClass, 'min-h-12', className)}
      {...rest}
    />
  );
});
