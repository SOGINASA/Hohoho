import { cn } from '../../lib/classnames';

interface Props {
  /** Высота знака в пикселях; надпись подстраивается под неё */
  size?: number;
  /** Только знак, без надписи — для узких мест */
  markOnly?: boolean;
  className?: string;
}

/** Знак Hohoho: варежка со звездой на хвойном квадрате. Вектор, чтобы был чётким в любом размере. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      width={size}
      height={size}
      aria-hidden
      className={cn('shrink-0', className)}
    >
      <rect width="1024" height="1024" rx="232" fill="#1F3D2B" />
      <path
        d="M330 607 C309 582 291 507 300 429 C310 335 374 235 464 216 C536 200 597 228 627 278 C656 323 650 383 634 451 L682 408 C716 378 754 396 767 429 C781 461 764 490 739 515 L658 607 Z"
        fill="#F7F1E6"
      />
      <path
        d="M337 624 H648 C676 624 686 662 686 699 C686 739 656 766 615 766 H354 C316 766 299 741 299 701 C299 669 313 632 337 624 Z"
        fill="#F7F1E6"
      />
      <polygon
        points="496,639 513,673 551,677 523,702 530,739 496,721 462,739 469,702 441,677 479,673"
        fill="#C9A24A"
      />
    </svg>
  );
}

export function Logo({ size = 28, markOnly, className }: Props) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      {markOnly ? (
        <span className="sr-only">Hohoho</span>
      ) : (
        <span
          className="font-display font-semibold leading-none text-heading"
          style={{ fontSize: Math.round(size * 0.78) }}
        >
          Hohoho
        </span>
      )}
    </span>
  );
}
