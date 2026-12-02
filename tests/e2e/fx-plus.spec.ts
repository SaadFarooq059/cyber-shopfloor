import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

test('C2: the spotlight picks the sample, then each test plays its check', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/plus/assessment/');
  await page.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
  const live = page.getByTestId('fx-live');
  // Checked in the visible log (last five events): under load two events can land in one frame and the live
  // region only holds the latest.
  const log = page.getByTestId('fx-log');
  await expect(log).toContainText('picks the sample at random', { timeout: 8000 });
  await expect(log).toContainText('External scan', { timeout: 8000 });
  const tests = page.getByRole('group', { name: 'Tests' });
  await tests.getByRole('button', { name: /CEP-03/ }).click();
  await expect(live).toContainText(/Test file to .*: (blocked|it got through)/, { timeout: 8000 });
  await tests.getByRole('button', { name: /CEP-04/ }).click();
  await expect(live).toContainText(/untrusted browser: (MFA prompt shown|no MFA prompt)/, { timeout: 8000 });
  expect(errors).toEqual([]);
});
