import { shopDomain, validatePublicUrl } from './validate-public-url';

describe('validatePublicUrl', () => {
  it('принимает ссылку без протокола', () => {
    expect(validatePublicUrl('kaspi.kz/shop/p/123').ok).toBe(true);
  });
  it('отклоняет не-ссылки и чужие протоколы', () => {
    expect(validatePublicUrl('купить носки').ok).toBe(false);
    expect(validatePublicUrl('javascript:alert(1)').ok).toBe(false);
    expect(validatePublicUrl('http://localhost:3000').ok).toBe(false);
  });
  it('домен магазина без www', () => {
    expect(shopDomain('https://www.wildberries.ru/catalog/1')).toBe('wildberries.ru');
  });
});
