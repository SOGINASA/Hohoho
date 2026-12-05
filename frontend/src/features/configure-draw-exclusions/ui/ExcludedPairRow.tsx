import { useTranslation } from '@/shared/lib/i18n';
import { Icon } from '@/shared/ui/icon';

/** Связка людей, соединённых ниточкой. Ножницы режут ниточку — исключение снимается. */
export function ExcludedPairRow({
  names,
  onCut,
  disabled,
}: {
  names: string[];
  onCut: () => void;
  disabled?: boolean;
}) {
  const t = useTranslation();
  return (
    <li className="flex min-h-14 items-center gap-3 border-b-[0.5px] border-separator py-2 last:border-b-0">
      <span className="flex flex-1 flex-wrap items-center gap-x-1 gap-y-1">
        {names.map((name, index) => (
          <span key={`${name}-${index}`} className="inline-flex items-center gap-1">
            {index > 0 && <Icon name="thread" size={22} className="text-danger" />}
            <span className="font-medium">{name}</span>
          </span>
        ))}
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={onCut}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted hover:bg-surface hover:text-danger"
      >
        <Icon name="scissors" size={20} /> {t('Разрезать')}
      </button>
    </li>
  );
}
