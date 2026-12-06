export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'chrome';
export type ButtonSize = 'md' | 'sm' | 'icon';

/**
 * Кнопки-капсулы как в iOS: заливка без рамок, нажатие — лёгкое сжатие и затемнение.
 * secondary — «тонированная» (серый фон, акцентный текст), ghost — просто акцентный текст.
 */
const base =
  'relative inline-flex select-none items-center justify-center gap-2 font-semibold whitespace-nowrap rounded-full ' +
  'transition-[transform,background-color,opacity,filter] duration-150 ease-out ' +
  'active:scale-[0.97] active:opacity-80 active:duration-0 disabled:pointer-events-none disabled:opacity-40 ' +
  'aria-busy:pointer-events-none';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent-fill text-on-accent hover:brightness-110',
  secondary: 'bg-fill text-accent hover:bg-fill-strong',
  ghost: 'text-accent hover:bg-fill',
  danger:
    'bg-[color-mix(in_srgb,var(--danger)_13%,transparent)] text-danger hover:bg-[color-mix(in_srgb,var(--danger)_20%,transparent)]',
  chrome: 'bg-chrome text-on-chrome hover:brightness-110',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-[50px] px-6 text-[17px]',
  sm: 'min-h-9 px-4 text-[15px]',
  icon: 'size-11',
};

export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md') =>
  `${base} ${variants[variant]} ${sizes[size]}`;
