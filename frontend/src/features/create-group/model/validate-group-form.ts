import type { Currency } from '@/shared/lib/money';

export interface GroupFormValues {
  name: string;
  /** Целые единицы валюты: 10000 = 10 000 ₸ */
  budget: string;
  currency: Currency;
  /** YYYY-MM-DD из <input type="date"> */
  drawDate: string;
  exchangeDate: string;
}

export type GroupFormErrors = Partial<Record<keyof GroupFormValues, string>>;

const todayKey = (now: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Almaty',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

export function validateGroupForm(
  values: GroupFormValues,
  now = new Date(),
  { allowPastDraw = false } = {},
): GroupFormErrors {
  const errors: GroupFormErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = 'Придумай название — так группу узнают в списке';
  else if (name.length > 60) errors.name = 'Не длиннее 60 символов';

  const budget = Number(values.budget.replace(/\s/g, ''));
  if (!values.budget.trim() || !Number.isFinite(budget) || budget <= 0)
    errors.budget = 'Укажи бюджет больше нуля';
  else if (!Number.isInteger(budget)) errors.budget = 'Без копеек, целым числом';
  else if (budget > 10_000_000) errors.budget = 'Слишком большой бюджет';

  const today = todayKey(now);
  if (!values.drawDate) errors.drawDate = 'Когда тянем бумажки?';
  else if (!allowPastDraw && values.drawDate < today) errors.drawDate = 'Эта дата уже прошла';

  if (!values.exchangeDate) errors.exchangeDate = 'Когда дарим?';
  else if (values.drawDate && values.exchangeDate < values.drawDate)
    errors.exchangeDate = 'Вручение не может быть раньше жеребьёвки';

  return errors;
}

export const budgetToMinor = (budget: string) => Math.round(Number(budget.replace(/\s/g, '')) * 100);
