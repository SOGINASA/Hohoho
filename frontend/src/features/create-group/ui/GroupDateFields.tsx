import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';

interface Props {
  drawDate: string;
  exchangeDate: string;
  errors: { drawDate?: string; exchangeDate?: string };
  onChange: (next: { drawDate?: string; exchangeDate?: string }) => void;
  drawLocked?: boolean;
}

export function GroupDateFields({ drawDate, exchangeDate, errors, onChange, drawLocked }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        label="Жеребьёвка"
        hint={
          drawLocked
            ? 'Жеребьёвка уже прошла, дату не поменять'
            : 'В этот день бумажки вытянутся сами, если не запустишь раньше'
        }
        error={errors.drawDate}
      >
        <Input
          type="date"
          value={drawDate}
          disabled={drawLocked}
          onChange={(event) => onChange({ drawDate: event.target.value })}
        />
      </FormField>
      <FormField label="Вручение" hint="День, когда дарим" error={errors.exchangeDate}>
        <Input
          type="date"
          value={exchangeDate}
          min={drawDate || undefined}
          onChange={(event) => onChange({ exchangeDate: event.target.value })}
        />
      </FormField>
    </div>
  );
}
