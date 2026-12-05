import { useTranslation } from '@/shared/lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/classnames';
import { Icon } from '@/shared/ui/icon';

/** Код приглашения одной кнопкой: нажал — код в буфере, на 1,5 с галочка */
export function CopyInviteCodeButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? t('Код скопирован') : t('Скопировать код приглашения {0}', code)}
      aria-live="polite"
      className={cn(
        'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors active:scale-95',
        copied ? 'bg-success/15 text-success' : 'bg-fill text-accent hover:bg-fill-strong',
        className,
      )}
    >
      <Icon name={copied ? 'check' : 'copy'} size={15} />
      <span className="font-mono tracking-[0.12em]">{copied ? t('Скопировано') : code}</span>
    </button>
  );
}
