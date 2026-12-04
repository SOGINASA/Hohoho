import { cn } from '@/shared/lib/classnames';

export function UserName({ name, className, me }: { name: string; className?: string; me?: boolean }) {
  return (
    <span className={cn('min-w-0 truncate', className)} title={name}>
      {name}
      {me && <span className="ml-1.5 text-sm font-normal text-muted">это ты</span>}
    </span>
  );
}
