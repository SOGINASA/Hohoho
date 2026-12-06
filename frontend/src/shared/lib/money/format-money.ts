import { getIntlLocale, getLocale } from '../i18n';

export type Currency = 'KZT' | 'RUB' | 'USD';

export interface Money {
  /** В минимальных единицах (тиын, копейки, центы) — так договорились с бэкендом. */
  amountMinor: number;
  currency: Currency;
}

const symbol: Record<Currency, string> = { KZT: '₸', RUB: '₽', USD: '$' };
const NBSP = ' ';

/** 1500000 KZT → «15 000 ₸» с неразрывными пробелами. */
export function formatMoney({ amountMinor, currency }: Money): string {
  const amount = Math.round(amountMinor / 100);
  const digits = amount.toLocaleString(getIntlLocale()).replace(/\s/g, NBSP);
  return currency === 'USD' ? `$${digits}` : `${digits}${NBSP}${symbol[currency]}`;
}

export const formatBudget = (money: Money) =>
  getLocale() === 'kk' ? `${formatMoney(money)}${NBSP}дейін` : `до${NBSP}${formatMoney(money)}`;

export const currencySymbol = (currency: Currency) => symbol[currency];

/** Быстрые суммы при создании группы (раздел 7, п. 2) */
export const budgetPresets: Record<Currency, number[]> = {
  KZT: [3000, 5000, 10000, 15000],
  RUB: [500, 1000, 2000, 3000],
  USD: [10, 20, 30, 50],
};
