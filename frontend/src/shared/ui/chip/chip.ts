/** Чипы выбора (бюджет, размеры, участники): заливка без рамок, выбранный — акцентом */
export const chipClass = (selected: boolean) =>
  [
    'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-3.5 text-[15px] tabular select-none',
    'transition-[background-color,color,transform] duration-150 active:scale-95 active:duration-0',
    selected
      ? 'bg-accent-fill text-on-accent font-medium motion-safe:animate-[pop_300ms_var(--ease-spring)]'
      : 'bg-fill text-text hover:bg-fill-strong',
  ].join(' ');
