import { useState } from 'react';
import { cn } from '../../lib/classnames';

const bulbColors = ['var(--mandarin)', 'var(--cranberry)', 'var(--foil)', '#2f6b47', '#5b7fb0'];

interface Props {
  total: number;
  lit: number;
  className?: string;
  label: string;
}

/**
 * Прогресс группы (раздел 7, п. 23): лампочка = подарок, горит = получен.
 * Лампочки не привязаны к людям: горят первые `lit`, порядок цвета фиксированный.
 * Мерцание только у тех, что зажглись после прошлого рендера.
 */
export function Garland({ total, lit, className, label }: Props) {
  // Прошлое значение храним в состоянии и сверяем при рендере (без эффекта и ref)
  const [previous, setPrevious] = useState(lit);
  const [litFrom, setLitFrom] = useState(lit);
  if (lit !== previous) {
    setPrevious(lit);
    setLitFrom(lit > previous ? previous : lit);
  }

  const count = Math.max(total, 1);
  const width = count * 36;

  return (
    <div role="img" aria-label={label} className={cn('w-full overflow-x-auto', className)}>
      <svg
        viewBox={`0 0 ${width} 54`}
        className="h-14 min-w-full"
        style={{ width: Math.max(width, 280) }}
        preserveAspectRatio="xMidYMin meet"
      >
        <path
          d={`M0 10 ${Array.from({ length: count }, (_, i) => `Q ${i * 36 + 18} 26 ${i * 36 + 36} 10`).join(' ')}`}
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="1.5"
        />
        {Array.from({ length: count }, (_, i) => {
          const on = i < lit;
          const animate = i >= litFrom && i < lit;
          const cx = i * 36 + 18;
          return (
            <g key={i} transform={`translate(${cx} 18) rotate(${i % 2 ? 6 : -6})`}>
              <rect x="-4" y="0" width="8" height="6" rx="1" fill="var(--text-muted)" />
              <path
                d="M0 6 C -9 9 -9 26 0 30 C 9 26 9 9 0 6 Z"
                fill={on ? bulbColors[i % bulbColors.length] : 'var(--border)'}
                stroke={on ? 'none' : 'var(--border-control)'}
                strokeWidth="1"
                style={animate ? { animation: 'bulb-on 400ms ease-out' } : undefined}
              />
              {on && <ellipse cx="-2.5" cy="14" rx="1.6" ry="4" fill="#fff" opacity=".45" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
