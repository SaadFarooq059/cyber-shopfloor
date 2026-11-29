import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

test('B1: placing devices redraws the scope boundary and says so', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/essentials/scope/');
  await page.getByRole('group', { name: 'Finance PCs (x3)' }).getByText('In scope', { exact: true }).click();
  await expect(page.getByTestId('fx-live')).toContainText('Finance PCs is now inside the scope boundary.');
  await page.getByRole('group', { name: 'CNC panel saw controller' }).getByText('Check / seek advice', { exact: true }).click();
  await expect(page.getByTestId('fx-live')).toContainText('CNC panel saw controller marked: check / seek advice.');
  expect(errors).toEqual([]);
});

test('B2: each fix plays its control; an ineffective fix visibly fails; the budget counts down', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/essentials/controls/');
  await page.getByRole('radio', { name: /Change the shared admin password/ }).check();
  await expect(page.getByTestId('fx-live')).toContainText('Finance PCs: access still open.', { timeout: 6000 });
  await page.getByRole('radio', { name: /Disable internet-facing admin/ }).check();
  await expect(page.getByTestId('fx-live')).toContainText('firewall up', { timeout: 8000 });
  await expect(page.getByText('Budget used:')).toContainText('3 of');
  expect(errors).toEqual([]);
});
