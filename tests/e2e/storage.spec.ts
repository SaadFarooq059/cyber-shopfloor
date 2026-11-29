import { expect, test } from '@playwright/test';
import { chooseCompany, trackErrors } from './helpers';

test('the app works when browser storage is blocked (storage is optional)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await chooseCompany(page, /Kestrelby/);
  await page.goto('/awareness/A6/');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByRole('button', { name: 'Check the order' })).toBeVisible();
  await page.goto('/company/');
  await expect(page.getByTestId('factory-list')).toBeVisible();
  expect(errors).toEqual([]);
});

test('reset progress clears saved results', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Your name (optional)').fill('Test Learner');
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await page.getByRole('button', { name: 'Yes, reset' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Progress cleared.' })).toBeVisible();
  await expect(page.getByLabel('Your name (optional)')).toHaveValue('');
});
