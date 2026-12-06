import { useTranslation } from '@/shared/lib/i18n';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/classnames';
import { useScrolled } from '@/shared/lib/scroll';
import { Icon } from '@/shared/ui/icon';

interface Props {
  title?: string;
  back?: string;
  backLabel?: string;
}

/**
 * Шапка на телефоне, как навигационная панель iOS: у верхнего края прозрачная,
 * при прокрутке — стекло и тонкая линия. Назад — шеврон с подписью, заголовок по центру.
 */
export function AppHeader({ title, back, backLabel }: Props) {
  const t = useTranslation();
  const scrolled = useScrolled();
  return (
    <header
      className={cn(
        'pt-safe sticky top-0 z-30 transition-[background-color,box-shadow] duration-200 lg:hidden',
        scrolled ? 'glass [box-shadow:inset_0_-0.5px_0_var(--separator)]' : 'bg-surface',
      )}
    >
      <div className="relative grid min-h-[50px] grid-cols-[1fr_auto_1fr] items-center px-1">
        {back ? (
          <Link
            to={back}
            className="flex h-11 items-center gap-0.5 justify-self-start rounded-full pr-3 pl-1 text-[17px] text-accent active:opacity-50"
          >
            <Icon name="chevronLeft" size={26} />
            <span className="max-w-[28vw] truncate">{backLabel ?? t('Группы')}</span>
          </Link>
        ) : (
          <span />
        )}
        {title ? (
          <p className="max-w-[46vw] truncate text-center text-[17px] font-semibold text-text">{title}</p>
        ) : (
          <span />
        )}
        <span />
      </div>
    </header>
  );
}
