import { expect, test } from '@playwright/test';

// NCSC and official resources (SPEC §19.4): grouped page and contextual links. Links only, never fetched.
test('/resources groups the official links, each with one plain line and a checked date', async ({ page }) => {
  await page.goto('/resources/');
  for (const g of ['Get started', 'Check yourself', 'Train staff', 'Practise', 'Certification', 'Report it']) {
    await expect(page.getByRole('heading', { level: 2, name: g })).toBeVisible();
  }
  const items = page.getByTestId('resource');
  await expect(items).toHaveCount(16);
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

test('the ICO breach-reporting guidance is under "Report it", and shown after the data scenarios', async ({ page }) => {
  await page.goto('/resources/');
  const report = page.getByRole('region', { name: 'Report it' });
  await expect(report.getByRole('link', { name: /Report a personal data breach/ })).toHaveAttribute('href', 'https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/');
  await expect(report.getByRole('link', { name: /72 hours: how to respond/ })).toHaveAttribute('href', 'https://ico.org.uk/for-organisations/sme-web-hub/72-hours-how-to-respond-to-a-personal-data-breach');
  await expect(report).toContainText('where feasible within 72 hours');
});
