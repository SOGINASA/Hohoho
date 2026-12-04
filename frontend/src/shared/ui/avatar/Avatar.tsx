import { cn } from '../../lib/classnames';
import { findIllustration, mittenColors, mittenSpec, ornamentSpec } from '../illustration';

type Size = 'sm' | 'md' | 'lg' | 'xl';
const sizes: Record<Size, string> = {
  sm: 'size-8 text-sm',
  md: 'size-11 text-base',
  lg: 'size-14 text-lg',
  xl: 'size-24 text-3xl',
};

const fallbackColors = ['#1F3D2B', '#A8233A', '#B84A12', '#2F6B47', '#8A6414', '#17263C'];
const hash = (value: string) => [...value].reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7);

interface Props {
  name: string;
  /** Фото пользователя */
  src?: string | null;
  /** Номер ёлочной игрушки 1–12 (A04) */
  ornament?: number | null;
  /** Номер варежки 1–6 (A03): аватар анонимного Санты */
  mitten?: number | null;
  size?: Size;
  className?: string;
  /** Подпись для скринридера. Для варежки — «Тайный Санта», а не «варежка» */
  label?: string;
}

export function Avatar({ name, src, ornament, mitten, size = 'md', className, label }: Props) {
  const ring = cn(
    'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full',
    sizes[size],
    className,
  );
  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const };

  if (src) {
    return (
      <span className={ring} {...a11y}>
        <img src={src} alt="" className="size-full object-cover" />
      </span>
    );
  }

  const art = mitten
    ? findIllustration(mittenSpec(mitten).file)
    : ornament
      ? findIllustration(ornamentSpec(ornament).file)
      : undefined;
  if (art) {
    return (
      <span className={cn(ring, 'bg-paper')} {...a11y}>
        <img src={art.src} alt="" className="size-[88%] object-contain" />
      </span>
    );
  }

  if (mitten) {
    // Заглушка варежки до картинок A03: силуэт нужного цвета
    const color = mittenColors[(mitten - 1) % mittenColors.length];
    return (
      <span className={cn(ring, 'bg-paper')} {...a11y}>
        <svg viewBox="0 0 24 24" className="size-[70%]" aria-hidden>
          <path d="M8.5 20.5v-9.3C8.5 7.5 10.6 4 14 4s5.5 3 5.5 6.4v10.1z" fill={color} />
          <path d="M8.5 13.2c-1.7-1.8-3.6-1.4-3.5.4.1 1.6 1.7 3 3.5 3.7z" fill={color} />
          <rect x="8" y="17.5" width="12" height="3.5" rx=".8" fill="#F7F1E6" opacity=".55" />
        </svg>
      </span>
    );
  }

  const color = fallbackColors[hash(name) % fallbackColors.length];
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span
      className={cn(ring, 'font-display font-semibold text-paper')}
      style={{ backgroundColor: color }}
      {...a11y}
    >
      {initial}
    </span>
  );
}
