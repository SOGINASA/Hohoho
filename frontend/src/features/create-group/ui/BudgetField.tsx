import { useTranslation } from '@/shared/lib/i18n';
import { budgetPresets, currencySymbol, type Currency } from '@/shared/lib/money';
import { cn } from '@/shared/lib/classnames';
import { FormField } from '@/shared/ui/form-field';
import { Input, fieldClass } from '@/shared/ui/input';
import { chipClass } from '@/shared/ui/chip';

interface Props {
  budget: string;
  currency: Currency;
  error?: string;
  onChange: (next: { budget?: string; currency?: Currency }) => void;
}

const currencies: Currency[] = ['KZT', 'RUB', 'USD'];
const group = (value: number) => value.toLocaleString('ru-RU');

/** Быстрые суммы — так обычно и договариваются (раздел 7, п. 2) */
export function BudgetField({ budget, currency, error, onChange }: Props) {
  const t = useTranslation();
  const numeric = Number(budget.replace(/\s/g, ''));
  return (
    <div className="flex flex-col gap-3">
      <FormField
        label={t('Бюджет на подарок')}
        error={error}
        hint={t('Верхняя граница: дешевле можно, дороже — нечестно')}
      >
        <div className="flex gap-2">
          <Input
            inputMode="numeric"
            value={budget}
            onChange={(event) => onChange({ budget: event.target.value.replace(/[^\d\s]/g, '') })}
            placeholder="10 000"
            className="tabular"
          />
          <select
            aria-label={t('Валюта')}
            value={currency}
            onChange={(event) => onChange({ currency: event.target.value as Currency })}
            className={cn(fieldClass.replace('w-full', 'w-24'), 'min-h-12 shrink-0 px-3')}
          >
            {currencies.map((item) => (
              <option key={item} value={item}>
                {currencySymbol(item)}
              </option>
            ))}
          </select>
        </div>
      </FormField>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Быстрые суммы')}>
        {budgetPresets[currency].map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={numeric === preset}
            onClick={() => onChange({ budget: group(preset) })}
            className={chipClass(numeric === preset)}
          >
            {group(preset)} {currencySymbol(currency)}
          </button>
        ))}
      </div>
    </div>
  );
}
