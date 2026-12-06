import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/classnames';
import { Icon, type IconName } from '../icon';

/**
 * Сгруппированный список в духе iOS (inset grouped): подпись сверху, светлая плашка
 * со скруглением, строки разделены тонкой линией с отступом слева, пояснение снизу.
 */
export function List({
  header,
  footer,
  children,
  className,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex flex-col', className)}>
      {header && <h2 className="mb-1.5 px-4 font-sans text-[13px] font-medium text-muted">{header}</h2>}
      <ul className="overflow-hidden rounded-[var(--radius-card)] bg-raised shadow-card">{children}</ul>
      {footer && <p className="mt-1.5 px-4 text-[13px] leading-[18px] text-muted">{footer}</p>}
    </section>
  );
}

type Tint = 'accent' | 'pine' | 'cranberry' | 'foil' | 'night' | 'muted';
const tints: Record<Tint, string> = {
  accent: 'bg-accent-fill text-on-accent',
  pine: 'bg-pine text-paper',
  cranberry: 'bg-cranberry text-white',
  foil: 'bg-foil text-pine',
  night: 'bg-[#2c5a44] text-white',
  muted: 'bg-fill-strong text-text',
};

interface ItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Значок в цветном квадрате, как в Настройках */
  icon?: IconName;
  tint?: Tint;
  /** Своё содержимое слева вместо значка (аватар и т. п.) */
  leading?: ReactNode;
  /** Значение справа серым */
  detail?: ReactNode;
  /** Своё содержимое справа (кнопка, бейдж) */
  trailing?: ReactNode;
  to?: string;
  onClick?: () => void;
  destructive?: boolean;
  className?: string;
  /** Подпись для экранного диктора, если видимого текста мало */
  ariaLabel?: string;
  /** Что-то рядом со строкой, но не внутри неё (например, диалог) */
  extra?: ReactNode;
}

export function ListItem({
  title,
  subtitle,
  icon,
  tint = 'accent',
  leading,
  detail,
  trailing,
  to,
  onClick,
  destructive,
  className,
  ariaLabel,
  extra,
}: ItemProps) {
  const interactive = Boolean(to || onClick);
  const hasLeading = Boolean(icon || leading);
  const body = (
    <>
      {icon && (
        <span className={cn('grid size-[30px] shrink-0 place-items-center rounded-[8px]', tints[tint])}>
          <Icon name={icon} size={18} />
        </span>
      )}
      {leading}
      <span className="flex min-w-0 flex-1 flex-col py-3">
        <span className={cn('text-[17px] leading-[22px]', destructive ? 'text-danger' : 'text-text')}>
          {title}
        </span>
        {subtitle && <span className="mt-0.5 text-[14px] leading-[19px] text-muted">{subtitle}</span>}
      </span>
      {detail && <span className="shrink-0 text-[17px] text-muted tabular">{detail}</span>}
      {trailing}
      {to && <Icon name="chevronRight" size={18} className="-mr-1 shrink-0 text-muted/60" />}
    </>
  );
  const rowClass = cn(
    'relative flex min-h-[50px] w-full items-center gap-3 px-4 text-left',
    interactive && 'press',
    className,
  );
  return (
    <li
      className={cn(
        'relative',
        // разделитель начинается после значка, как в iOS; у последней строки его нет
        'after:absolute after:right-0 after:bottom-0 after:h-px after:origin-bottom after:scale-y-50 after:bg-separator last:after:hidden',
        hasLeading ? 'after:left-[58px]' : 'after:left-4',
      )}
    >
      {to ? (
        <Link to={to} className={rowClass} aria-label={ariaLabel}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={rowClass} aria-label={ariaLabel}>
          {body}
        </button>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
      {extra}
    </li>
  );
}
