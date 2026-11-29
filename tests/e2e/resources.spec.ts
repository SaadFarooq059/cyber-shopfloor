import { expect, test } from '@playwright/test';

// NCSC and official resources (SPEC §19.4): grouped page and contextual links. Links only, never fetched.
test('/resources groups the official links, each with one plain line and a checked date', async ({ page }) => {
  await page.goto('/resources/');
  for (const g of ['Get started', 'Check yourself', 'Train staff', 'Practise', 'Certification', 'Report it']) {
    await expect(page.getByRole('heading', { level: 2, name: g })).toBeVisible();
  }
  const items = page.getByTestId('resource');
  await expect(items).toHaveCount(14);
  await expect(page.getByRole('link', { name: /Cyber Action Toolkit/ })).toHaveAttribute('href', 'https://cybertoolkit.service.ncsc.gov.uk/');
  await expect(page.getByRole('link', { name: /Danzell question set preview/ })).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(items.first()).toContainText('Link checked');
});

test('contextual resources on B2 controls, C tests and the report', async ({ page }) => {
  await page.goto('/essentials/controls/');
  await expect(page.getByRole('complementary', { name: 'Official resources' }).first()).toContainText('Requirements for IT Infrastructure v3.3');
  await page.goto('/plus/assessment/');
  await page.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
  await expect(page.getByRole('complementary', { name: 'Official resources' }).first()).toContainText('Cyber Essentials Plus test specification');
  await page.goto('/report/');
  await expect(page.getByRole('region', { name: 'Action plan' }).getByRole('complementary', { name: 'Official resources' })).toContainText('Cyber Action Toolkit');
});
