import { formatBudget, type Money } from '@/shared/lib/money';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/lib/classnames';

export function GroupBudget({ budget, className }: { budget: Money; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 tabular', className)}>
      <Icon name="mandarin" size={18} className="text-decor" />
      {formatBudget(budget)}
    </span>
  );
}
