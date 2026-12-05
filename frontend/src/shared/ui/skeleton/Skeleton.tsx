import { useTranslation } from '@/shared/lib/i18n';
import { cn } from '../../lib/classnames';

/** Бумажные полоски с медленным переливом — вместо серых прямоугольников */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'block rounded-[var(--radius-paper)] bg-raised',
        'bg-[linear-gradient(90deg,var(--surface-raised)_0%,var(--surface)_50%,var(--surface-raised)_100%)] bg-[length:400px_100%]',
        'motion-safe:animate-[paper-shimmer_1.6s_ease-in-out_infinite]',
        className,
      )}
    />
  );
}

export function SkeletonList({ rows = 3, className }: { rows?: number; className?: string }) {
  const t = useTranslation();
  return (
    <div className={cn('flex flex-col gap-3', className)} role="status" aria-label={t('Загружаю')}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-20" />
      ))}
    </div>
  );
}
