import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('ссылка-приглашение переживает вход и ведёт к вступлению', async ({ page }) => {
  await page.goto('/join/K7MQX4');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await expect(page.getByText('Офис, 3 этаж')).toBeVisible();

  await signIn(page, 'aigerim@demo.kz');
  // Айгерим уже в группе — значит, её сразу пускает к группе, а не на список
  await expect(page).toHaveURL(/\/(join\/K7MQX4|groups\/g1)/);
});

test('новый пользователь по коду вступает и попадает в вишлист', async ({ page }) => {
  await page.goto('/sign-up?next=%2Fjoin%2FK7MQX4');
  await page.getByLabel('Имя').fill('Дана');
  await page.getByLabel('Почта').fill('dana@mail.kz');
  await page.getByLabel('Пароль').fill('secret12');
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  await expect(page).toHaveURL(/\/join\/K7MQX4/);
  await page.getByRole('button', { name: 'Вступить' }).click();
  await expect(page).toHaveURL(/\/groups\/g1\/wishlist/);
});
