import { expect, test } from '@playwright/test';
import { signInFresh } from './helpers';

test('язык главной сохраняется после перезагрузки, навбар помещается на экране', async ({ page }, info) => {
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Қазақша', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Қағазсыз, құпиясы сақталған Құпия Санта');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.getByRole('button', { name: 'Қазақша', exact: true })).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Бастау', exact: true })).toBeInViewport();
  expect((await page.locator('header').boundingBox())!.height).toBeLessThanOrEqual(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/language-home-${info.project.name}.png` });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Қағазсыз, құпиясы сақталған Құпия Санта');
  await page.getByRole('button', { name: 'Русский', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Тайный Санта без бумажек и спойлеров');
});

test('профиль переключается без потери ввода, язык сохраняется между экранами', async ({ page }, info) => {
  await signInFresh(page, 'aigerim@demo.kz', '/profile');
  const settings = page.getByRole('heading', { name: 'Язык интерфейса', exact: true }).locator('..');
  await page.getByLabel('Имя', { exact: true }).fill('Мои группы');
  await settings.getByRole('button', { name: 'Қазақша', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Интерфейс тілі', exact: true })).toBeVisible();
  await expect(page.getByLabel('Аты', { exact: true })).toHaveValue('Мои группы');
  await expect(page.getByRole('switch', { name: 'Қар', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/language-profile-${info.project.name}.png`, fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Интерфейс тілі', exact: true })).toBeVisible();
  await page.goto('/groups');
  await expect(page.getByRole('heading', { name: 'Менің топтарым', exact: true })).toBeVisible();
});
