import { cn } from '../../lib/classnames';

/** Переключатель iOS: настоящий checkbox (работает с клавиатурой и экранным диктором), нарисованный как тумблер */
export function Switch({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <span className={cn('relative inline-flex h-[31px] w-[51px] shrink-0', className)}>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer absolute inset-0 z-10 cursor-pointer appearance-none rounded-full"
      />
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-fill-strong transition-colors duration-200 peer-checked:bg-success peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus)]"
      />
      <span
        aria-hidden
        className="absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)] transition-transform duration-300 ease-[var(--ease-spring)] peer-checked:translate-x-5"
      />
    </span>
  );
}
