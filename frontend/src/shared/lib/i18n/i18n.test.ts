import { formatDate, formatDateHuman } from '../date';
import { formatBudget } from '../money';
import { plural } from '../plural';
import { getLocale, LOCALE_STORAGE_KEY, t, useLocaleStore } from './index';

describe('язык интерфейса', () => {
  it('сохраняет выбор и язык документа', () => {
    useLocaleStore.getState().setLocale('kk');
    expect(getLocale()).toBe('kk');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('kk');
    expect(document.documentElement.lang).toBe('kk');
    expect(t('Создать группу')).toBe('Топ құру');
  });

  it('переводит шаблон, сохраняя пользовательские значения', () => {
    useLocaleStore.getState().setLocale('kk');
    expect(t('Тебя зовут в «{0}». Код: {1}', 'Мои группы', 'K7MQX4')).toBe(
      'Сені «Мои группы» тобына шақырады. Код: K7MQX4',
    );
    expect(t('Незнакомая строка')).toBe('Незнакомая строка');
    expect(t('constructor')).toBe('constructor');
    useLocaleStore.getState().setLocale('ru');
    expect(t('Создать группу')).toBe('Создать группу');
  });

  it('использует казахские даты, суммы и формы после чисел', () => {
    useLocaleStore.getState().setLocale('kk');
    const now = new Date('2026-12-20T10:00:00+05:00');
    expect(formatDate('2026-12-25T12:00:00+05:00')).toContain('желтоқсан');
    expect(formatDateHuman('2026-12-21T12:00:00+05:00', 'Asia/Almaty', now)).toBe('ертең');
    expect(formatDateHuman('2026-12-22T12:00:00+05:00', 'Asia/Almaty', now)).toBe('сейсенбі күні');
    expect(formatBudget({ amountMinor: 1000000, currency: 'KZT' })).toBe('10 000 ₸ дейін');
    expect(plural(21, ['участник', 'участника', 'участников'])).toBe('21 қатысушы');
  });

  it('синхронизирует язык между вкладками', () => {
    window.dispatchEvent(new StorageEvent('storage', { key: LOCALE_STORAGE_KEY, newValue: 'kk' }));
    expect(getLocale()).toBe('kk');
    expect(document.documentElement.lang).toBe('kk');
    window.dispatchEvent(new StorageEvent('storage', { key: LOCALE_STORAGE_KEY, newValue: null }));
    expect(getLocale()).toBe('ru');
  });

  it('переключает язык при недоступном localStorage', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    try {
      useLocaleStore.getState().setLocale('kk');
      expect(t('Сохранить')).toBe('Сақтау');
    } finally {
      write.mockRestore();
    }
  });
});
