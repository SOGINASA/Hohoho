import { iconPaths, type IconName } from './icons';

interface Props {
  name: IconName;
  size?: number;
  className?: string;
  /** Если иконка одна передаёт смысл (кнопка без текста) — подпись обязательна */
  label?: string;
}

export function Icon({ name, size = 24, className, label }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {iconPaths[name]}
    </svg>
  );
}
