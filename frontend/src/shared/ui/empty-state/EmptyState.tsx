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
      className={cn(
        // На телефоне — по центру экрана, на широком — картинка слева, текст справа
        'flex flex-col items-center gap-4 py-6 text-center sm:flex-row sm:gap-8 sm:text-left',
        className,
      )}
    >
      {illustration && <Illustration name={illustration} className="w-40 shrink-0 sm:w-52" />}
      <div className="flex max-w-md flex-col items-center gap-3 sm:items-start">
        <h2 className="text-[22px] leading-7">{title}</h2>
        {children && <div className="text-muted">{children}</div>}
        {action}
      </div>
    </div>
  );
}
