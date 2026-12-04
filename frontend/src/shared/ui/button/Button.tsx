import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '../../lib/classnames';
import { Spinner } from '../spinner';
import { buttonClass, type ButtonSize, type ButtonVariant } from './button.variants';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Во время отправки кнопка не меняет размер: подпись остаётся, но скрыта под спиннером */
  loading?: boolean;
  block?: boolean;
  children: ReactNode;
}

export function Button({
  variant,
  size,
  loading,
  block,
  className,
  children,
  disabled,
  type,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type ?? 'button'}
      className={cn(buttonClass(variant, size), block && 'w-full', className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      {...rest}
    >
      <span className={cn('inline-flex items-center gap-2', loading && 'invisible')}>{children}</span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner />
        </span>
      )}
    </button>
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
}

export function ButtonLink({ variant, size, block, className, ...rest }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClass(variant, size), block && 'w-full', className as string)} {...rest} />
  );
}
