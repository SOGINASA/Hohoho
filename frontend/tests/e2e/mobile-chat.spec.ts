import { expect, test } from '@playwright/test';
import { signInFresh } from './helpers';

test.skip(({ isMobile }) => !isMobile, 'только телефон');

test('на телефоне сообщение Санте уходит, поле ввода не уезжает', async ({ page }) => {
  await signInFresh(page, 'aigerim@demo.kz', '/groups/g1/draw');
  await page.getByRole('button', { name: 'Тянуть бумажки' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Тянуть' }).click();
  await expect(page).toHaveURL(/recipient/);

  await page.goto('/groups/g1/chat');
  await page.getByRole('link', { name: /Я дарю/ }).click();
  const composer = page.locator('textarea');
  await composer.fill('Привет! Какой размер носишь?');
  await page.getByRole('button', { name: 'Отправить' }).click();
  await expect(page.getByText('Привет! Какой размер носишь?')).toBeVisible();
  await expect(composer).toBeInViewport();

  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
});
