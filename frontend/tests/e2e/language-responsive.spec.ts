import { expect, test, type Page } from '@playwright/test';
import { signInFresh } from './helpers';

const widths = [320, 360, 390, 640, 768, 1024, 1280, 1440];
const languages = [
  { code: 'ru', button: 'Русский', settings: 'Язык интерфейса' },
  { code: 'kk', button: 'Қазақша', settings: 'Интерфейс тілі' },
];

async function checkWidth(page: Page, description: string) {
  await page.evaluate(() => document.fonts.ready);
  const size = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(size.content, description).toBeLessThanOrEqual(size.viewport);
}

test('оба языка на главной и регистрации от телефона до десктопа', async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of languages) {
      await page.goto('/');
      await page.getByRole('button', { name: language.button, exact: true }).click();
      await checkWidth(page, `Главная ${language.code}, ${width}px`);
      const header = page.locator('header');
      expect((await header.boundingBox())!.height, `Навбар ${language.code}, ${width}px`).toBeLessThanOrEqual(
        60,
      );
      for (const button of await header.getByRole('button').all()) await expect(button).toBeInViewport();
      for (const link of await header.getByRole('link').all()) {
        if (await link.isVisible()) await expect(link).toBeInViewport();
      }
      if ([320, 768, 1024, 1440].includes(width)) {
        await page.screenshot({ path: `test-results/adaptive-home-${language.code}-${width}.png` });
      }
      await page.goto('/sign-up');
      await expect(page.getByLabel(language.code === 'ru' ? 'Имя' : 'Аты', { exact: true })).toBeVisible();
      await checkWidth(page, `Регистрация ${language.code}, ${width}px`);
    }
  }
});

test('оба языка в профиле, группах и навбаре после входа на всех ширинах', async ({ page }) => {
  test.setTimeout(120_000);
  await signInFresh(page, 'aigerim@demo.kz', '/profile');
  await expect(page.getByRole('heading', { name: 'Язык интерфейса', exact: true })).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of languages) {
      await page.goto('/profile');
      const section = page.getByRole('heading', { name: /^(Язык интерфейса|Интерфейс тілі)$/ }).locator('..');
      await section.getByRole('button', { name: language.button, exact: true }).click();
      await expect(page.getByRole('heading', { name: language.settings, exact: true })).toBeVisible();
      await checkWidth(page, `Профиль ${language.code}, ${width}px`);
      if ([320, 768, 1024, 1440].includes(width)) {
        await section.screenshot({
          path: `test-results/adaptive-profile-language-${language.code}-${width}.png`,
        });
      }
      await page.goto('/groups');
      await expect(page.getByRole('heading', { name: /^(Мои группы|Менің топтарым)$/ })).toBeVisible();
      await checkWidth(page, `Группы ${language.code}, ${width}px`);
      await page.goto('/');
      const header = page.locator('header');
      await expect(header.getByRole('link', { name: /^(Мои группы|Менің топтарым)$/ })).toBeVisible();
      await checkWidth(page, `Главная после входа ${language.code}, ${width}px`);
      expect((await header.boundingBox())!.height).toBeLessThanOrEqual(60);
    }
  }
});
