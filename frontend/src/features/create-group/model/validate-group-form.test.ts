import { budgetToMinor, validateGroupForm, type GroupFormValues } from './validate-group-form';

const now = new Date('2026-12-05T10:00:00+05:00');
const valid: GroupFormValues = {
  name: 'Офис, 3 этаж',
  budget: '10 000',
  currency: 'KZT',
  drawDate: '2026-12-20',
  exchangeDate: '2026-12-27',
};

describe('validateGroupForm', () => {
  it('принимает корректную форму', () => {
    expect(validateGroupForm(valid, now)).toEqual({});
  });
  it('пустое название и нулевой бюджет', () => {
    const errors = validateGroupForm({ ...valid, name: '  ', budget: '0' }, now);
    expect(errors.name).toBeDefined();
    expect(errors.budget).toBeDefined();
  });
  it('вручение раньше жеребьёвки', () => {
    expect(validateGroupForm({ ...valid, exchangeDate: '2026-12-19' }, now).exchangeDate).toBe(
      'Вручение не может быть раньше жеребьёвки',
    );
  });
  it('жеребьёвка в прошлом', () => {
    expect(validateGroupForm({ ...valid, drawDate: '2026-12-01' }, now).drawDate).toBe('Эта дата уже прошла');
  });
  it('бюджет в минимальных единицах', () => {
    expect(budgetToMinor('10 000')).toBe(1_000_000);
  });
});
