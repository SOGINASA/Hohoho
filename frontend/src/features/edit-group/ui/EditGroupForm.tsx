import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { Group } from '@/entities/group';
import { getErrorMessage } from '@/shared/api';
import { fromDateInput, toDateInput } from '@/shared/lib/date';
import type { Currency } from '@/shared/lib/money';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { toast } from '@/shared/ui/toast';
import { useEditGroup } from '../model/use-edit-group';

interface Props {
  group: Group;
  /** Поля бюджета и дат приходят слотами из create-group через страницу: соседние features не импортируются */
  renderBudget: (props: {
    budget: string;
    currency: Currency;
    error?: string;
    onChange: (next: { budget?: string; currency?: Currency }) => void;
    disabled: boolean;
  }) => ReactNode;
  renderDates: (props: {
    drawDate: string;
    exchangeDate: string;
    errors: { drawDate?: string; exchangeDate?: string };
    onChange: (next: { drawDate?: string; exchangeDate?: string }) => void;
    drawLocked: boolean;
  }) => ReactNode;
}

export function EditGroupForm({ group, renderBudget, renderDates }: Props) {
  const t = useTranslation();
  const drawn = group.phase !== 'gathering';
  const [name, setName] = useState(group.name);
  const [budget, setBudget] = useState((group.budget.amountMinor / 100).toLocaleString('ru-RU'));
  const [currency, setCurrency] = useState<Currency>(group.budget.currency);
  const [drawDate, setDrawDate] = useState(toDateInput(group.drawAt, group.timezone));
  const [exchangeDate, setExchangeDate] = useState(toDateInput(group.exchangeAt, group.timezone));
  const [errors, setErrors] = useState<{
    name?: string;
    budget?: string;
    drawDate?: string;
    exchangeDate?: string;
  }>({});
  const edit = useEditGroup(group.id);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.name = 'Название не может быть пустым';
    const amount = Number(budget.replace(/\s/g, ''));
    if (!drawn && (!Number.isInteger(amount) || amount <= 0)) found.budget = 'Укажи бюджет больше нуля';
    if (exchangeDate < drawDate) found.exchangeDate = 'Вручение не может быть раньше жеребьёвки';
    setErrors(found);
    if (Object.keys(found).length) return;
    edit.mutate(
      {
        name,
        exchangeAt: fromDateInput(exchangeDate),
        ...(!drawn && { budgetMinor: amount * 100, currency, drawAt: fromDateInput(drawDate) }),
      },
      { onSuccess: () => toast(t('Сохранено'), 'success') },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <FormField label={t('Название')} error={errors.name}>
        <Input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
      </FormField>
      {drawn ? (
        <p className="rounded-[var(--radius-control)] bg-raised p-3 text-sm text-muted">
          {t(
            'Жеребьёвка уже прошла: бюджет и её дату поменять нельзя, иначе получится нечестно. Дату вручения — можно.',
          )}
        </p>
      ) : (
        renderBudget({
          budget,
          currency,
          error: errors.budget,
          disabled: drawn,
          onChange: (next) => {
            if (next.budget !== undefined) setBudget(next.budget);
            if (next.currency) setCurrency(next.currency);
          },
        })
      )}
      {renderDates({
        drawDate,
        exchangeDate,
        errors,
        drawLocked: drawn,
        onChange: (next) => {
          if (next.drawDate !== undefined) setDrawDate(next.drawDate);
          if (next.exchangeDate !== undefined) setExchangeDate(next.exchangeDate);
        },
      })}
      {edit.isError && (
        <p role="alert" className="text-danger">
          {getErrorMessage(edit.error)}
        </p>
      )}
      <Button type="submit" loading={edit.isPending} className="sm:self-start">
        {t('Сохранить')}
      </Button>
    </form>
  );
}
