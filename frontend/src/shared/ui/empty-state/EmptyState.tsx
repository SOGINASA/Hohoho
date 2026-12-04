import type { ReactNode } from 'react';
import { cn } from '../../lib/classnames';
import { Illustration, type IllustrationName } from '../illustration';

interface Props {
  illustration?: IllustrationName;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ illustration, title, children, action, className }: Props) {
  return (
    <div
      className={cn('flex flex-col items-start gap-4 py-6 sm:flex-row sm:items-center sm:gap-8', className)}
    >
      {illustration && <Illustration name={illustration} className="w-40 shrink-0 sm:w-52" />}
      <div className="flex max-w-md flex-col items-start gap-3">
        <h2 className="text-[22px] leading-7">{title}</h2>
        {children && <div className="text-muted">{children}</div>}
        {action}
      </div>
    </div>
  );
}
