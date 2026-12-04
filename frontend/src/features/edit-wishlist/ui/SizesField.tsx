import { useState } from 'react';
import type { Sizes } from '@/entities/wishlist';
import { cn } from '@/shared/lib/classnames';
import { useWishlistPreferences } from '../model/use-wishlist-preferences';
import { chipClass } from '@/shared/ui/chip';

const clothing = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const shoes = Array.from({ length: 12 }, (_, i) => String(35 + i));

function Chips({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: string[];
  value: string | null;
  onPick: (next: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="text-[13px] font-medium text-muted">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onPick(value === option ? null : option)}
            className={cn(chipClass(value === option), 'min-w-11')}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Размеры чипами; повторное нажатие снимает выбор. Сохраняется сразу. */
export function SizesField({ groupId, initial }: { groupId: string; initial: Sizes }) {
  const [sizes, setSizes] = useState(initial);
  const save = useWishlistPreferences(groupId);
  const initialKey = `${initial.clothing ?? ''}|${initial.shoes ?? ''}`;
  const [synced, setSynced] = useState(initialKey);
  if (initialKey !== synced) {
    setSynced(initialKey);
    setSizes(initial);
  }

  const pick = (key: keyof Sizes, next: string | null) => {
    const updated = { ...sizes, [key]: next };
    setSizes(updated);
    save.mutate({ sizes: updated }, { onError: () => setSizes(sizes) });
  };

  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 px-4 text-[13px] font-medium text-muted">
        Размеры — по желанию, пустые Санта не увидит
      </legend>
      <div className="flex flex-col gap-4 rounded-[var(--radius-card)] bg-raised p-4 shadow-card">
        <Chips
          label="Одежда"
          options={clothing}
          value={sizes.clothing}
          onPick={(next) => pick('clothing', next)}
        />
        <Chips label="Обувь" options={shoes} value={sizes.shoes} onPick={(next) => pick('shoes', next)} />
      </div>
    </fieldset>
  );
}
