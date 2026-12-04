import { formatTime } from '@/shared/lib/date';

export function MessageTime({ iso, className }: { iso: string; className?: string }) {
  return (
    <time dateTime={iso} className={className}>
      {formatTime(iso)}
    </time>
  );
}
