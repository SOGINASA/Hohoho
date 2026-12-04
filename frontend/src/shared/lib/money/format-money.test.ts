import { formatBudget, formatMoney } from './format-money';

describe('formatMoney', () => {
  it('тенге с неразрывными пробелами', () => {
    expect(formatMoney({ amountMinor: 1_500_000, currency: 'KZT' })).toBe('15 000 ₸');
  });
  it('доллары со знаком впереди', () => {
    expect(formatMoney({ amountMinor: 3000, currency: 'USD' })).toBe('$30');
  });
  it('бюджет', () => {
    expect(formatBudget({ amountMinor: 1_000_000, currency: 'KZT' })).toBe('до 10 000 ₸');
  });
});
