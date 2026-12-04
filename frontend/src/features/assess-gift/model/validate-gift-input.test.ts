import { validateGiftInput } from './validate-gift-input';

describe('validateGiftInput', () => {
  it('описание', () => {
    expect(validateGiftInput({ kind: 'description', text: 'чай' })).toBeNull();
    expect(validateGiftInput({ kind: 'description', text: ' ' })).not.toBeNull();
  });
  it('ссылка', () => {
    expect(validateGiftInput({ kind: 'link', url: 'kaspi.kz/p/1' })).toBeNull();
    expect(validateGiftInput({ kind: 'link', url: 'не ссылка' })).not.toBeNull();
  });
  it('фото', () => {
    expect(validateGiftInput({ kind: 'photo', file: null })).toBe('Выбери фото подарка');
    const text = new File(['x'], 'a.txt', { type: 'text/plain' });
    expect(validateGiftInput({ kind: 'photo', file: text })).toBe('Нужна картинка');
  });
});
