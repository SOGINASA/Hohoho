import type { ReactNode } from 'react';
import { cn } from '../../lib/classnames';
import { Icon, type IconName } from '../icon';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'night';

const tones: Record<Tone, string> = {
  neutral: 'bg-fill text-muted',
  accent: 'bg-[color-mix(in_srgb,var(--accent-base)_16%,transparent)] text-accent',
  success: 'bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-success',
  warning: 'bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-warning',
  danger: 'bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-danger',
  night: 'bg-chrome text-on-chrome',
};

/** Статус никогда не передаётся только цветом: у бейджа всегда есть слово, а лучше и иконка */
export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-sm font-medium',
        tones[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </span>
  );
}
