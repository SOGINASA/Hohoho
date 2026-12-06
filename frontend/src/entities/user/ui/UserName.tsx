import { useTranslation } from '@/shared/lib/i18n';
import { cn } from '@/shared/lib/classnames';

export function UserName({ name, className, me }: { name: string; className?: string; me?: boolean }) {
  const t = useTranslation();
  return (
    <span className={cn('min-w-0 truncate', className)} title={name}>
      {name}
      {me && <span className="ml-1.5 text-sm font-normal text-muted">{t('это ты')}</span>}
    </span>
  );
}
