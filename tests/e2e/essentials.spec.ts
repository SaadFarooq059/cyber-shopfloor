import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

test('Module B: scope, controls with budget, questionnaire and a readiness sheet that prints on A4', async ({ page, browserName }, info) => {
  const errors = trackErrors(page);
  await freshStart(page);

  await page.goto('/essentials/scope/');
  const saw = page.getByRole('group', { name: 'CNC panel saw controller' });
  await saw.getByText('Check / seek advice').click();
  await expect(saw.locator('..')).toContainText('Right to check');
  const pcs = page.getByRole('group', { name: 'Finance PCs (x3)' });
  await pcs.getByText('In scope', { exact: true }).click();

  await page.goto('/essentials/controls/');
  await expect(page.getByText('Budget used: 0 of 16 points')).toBeVisible();
  await page.getByRole('radio', { name: /Give each user their own standard account/ }).check();
  await expect(page.getByText('Budget used: 3 of 16 points')).toBeVisible();
  await expect(page.getByText('Best fix')).toBeVisible();
  await expect(page.getByRole('meter', { name: 'User access control readiness' })).toHaveAttribute('aria-valuenow', '33');

  await page.goto('/essentials/questionnaire/');
  await page.getByLabel('Who is responsible?').nth(3).selectOption({ label: 'Chris Dunn, Operations Manager & Cyber Security Champion' });
  await expect(page.getByText(/must be made by a board-level person/)).toBeVisible();
  await page.getByLabel('Who is responsible?').nth(3).selectOption({ label: 'Sarah Holt, Managing Director (board level)' });
  await expect(page.getByText(/must be made by a board-level person/)).toBeHidden();

  await page.goto('/action-sheet/?v=essentials');
  await expect(page.getByLabel('One confirmed fact')).toHaveValue(/Finance PCs \(x3\) is in scope/);
  await expect(page.getByLabel('Action owner')).toHaveValue('');
  await page.getByLabel('Action owner').fill('Chris Dunn');
  await page.reload();
  await expect(page.getByLabel('Action owner')).toHaveValue('Chris Dunn');

  // Print view: navigation and buttons hidden, typed text printed.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeHidden();
  await expect(page.locator('.print-only').filter({ hasText: 'Chris Dunn' })).toBeVisible();
  if (browserName === 'chromium' && info.project.name === 'projector-1280') {
    const pdf = await page.pdf({ format: 'A4', printBackground: false });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(pages).toBeGreaterThan(0);
    expect(pages).toBeLessThanOrEqual(2);
  }
  expect(errors).toEqual([]);
});
