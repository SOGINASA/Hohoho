import { cn } from '../../lib/classnames';

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role={label ? 'status' : undefined} className={cn('inline-flex items-center', className)}>
      <span
        aria-hidden
        className="block size-5 rounded-full border-2 border-current border-r-transparent motion-safe:animate-[spin_700ms_linear_infinite]"
      />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
