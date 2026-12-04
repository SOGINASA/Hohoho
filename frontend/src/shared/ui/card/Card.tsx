import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/classnames';

type Variant = 'card' | 'paper' | 'flat';

interface Props extends HTMLAttributes<HTMLDivElement> {
  variant?: Variant;
  /** Лёгкий поворот бумажки, не чаще одной на экран. Угол фиксированный — ничего не дёргается */
  tilt?: number;
}

const variants: Record<Variant, string> = {
  // картон: карточки групп, конверты
  card: 'rounded-[var(--radius-card)] bg-raised shadow-card',
  // бумага: бумажки, листы вишлиста, бирки — почти острые углы
  paper: 'rounded-[var(--radius-paper)] bg-raised shadow-paper',
  // статичный блок: граница вместо тени
  flat: 'rounded-[var(--radius-card)] bg-raised',
};

export function Card({ variant = 'card', tilt, className, style, ...rest }: Props) {
  return (
    <div
      className={cn(variants[variant], className)}
      style={tilt ? { transform: `rotate(${tilt}deg)`, ...style } : style}
      {...rest}
    />
  );
}
