import { expect, type Page } from '@playwright/test';

/** Демо-аккаунты мок-бэкенда (src/mocks/db.ts) */
export async function signIn(page: Page, email: string, password = 'demo1234') {
  await page.getByLabel('Почта').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
}

export async function signInFresh(page: Page, email: string, path = '/groups') {
  await page.goto(path);
  await expect(page).toHaveURL(/sign-in/);
  await signIn(page, email);
}
