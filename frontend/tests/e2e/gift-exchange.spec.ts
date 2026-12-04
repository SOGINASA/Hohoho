import { expect, test } from '@playwright/test';
import { signInFresh } from './helpers';

test('организатор проводит жеребьёвку и вскрывает конверт', async ({ page }) => {
  await signInFresh(page, 'aigerim@demo.kz', '/groups/g1/draw');
  await page.getByRole('button', { name: 'Тянуть бумажки' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Тянуть' }).click();
  await expect(page).toHaveURL(/\/groups\/g1\/recipient/);
  await page.getByRole('button', { name: 'Вскрыть' }).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
  // В заголовке вкладки нет имени получателя
  await expect(page).not.toHaveTitle(/Боря|Вика|Гоша/);
});
