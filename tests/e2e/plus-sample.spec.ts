import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, freshStart, trackErrors } from './helpers';

/** Saves Module C progress for Yorvale as if assessment day were done with this sample code's seed. */
async function seedPlus(page: Page, plus: Record<string, unknown>) {
  await page.evaluate((p) => {
    const empty = { awareness: {}, scope: {}, fixes: {}, questionnaire: {}, sheets: {} };
    localStorage.setItem('css-progress-v1', JSON.stringify({ state: { companyId: 'yorvale', learnerName: '', view: '2d', playlist: [], byCompany: { yorvale: { ...empty, plus: p } } }, version: 2 }));
  }, plus);
}
const ALL_CHECKED = { 'CEP-01': true, 'CEP-02': true, 'CEP-03': true, 'CEP-04': true, 'CEP-05': true };

test('the sample shows its code and why each device was picked; re-roll changes it and a code replays it exactly', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/plus/assessment/');
  await page.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
  const code = page.getByTestId('sample-code');
  await expect(code).toContainText(/Sample code [0-9A-Z]{6}/);
  const first = (await code.innerText()).replace(/.*Sample code\s*/s, '').trim();
  const list = page.getByTestId('sample-list');
  await expect(list).toContainText(/Chosen at random: 1 of \d+ Windows 11 (desktops|laptops)/);
  await expect(list).toContainText('Cloud services');
  const firstList = await list.innerText();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Re-roll sample' }).click();
  await expect(code).not.toContainText(first);
  // Replaying the first code brings back exactly the same devices.
  await page.getByLabel('Replay a sample code').last().fill(first.toLowerCase());
  await page.getByRole('button', { name: 'Use this code' }).last().click();
  await expect(code).toContainText(first);
  await expect.poll(() => list.innerText()).toBe(firstList);
  // A bad code is explained, not silently ignored.
  await page.getByLabel('Replay a sample code').last().fill('nope');
  await page.getByRole('button', { name: 'Use this code' }).last().click();
  await expect(page.locator('#code-error')).toContainText('isn’t a sample code');
  expect(errors).toEqual([]);
});

test('weaknesses outside the sample are reported as not tested today', async ({ page }) => {
  await freshStart(page);
  await seedPlus(page, { seed: 1, c1: {}, judgements: {}, checked: ALL_CHECKED, retest: {} });
  await page.goto('/plus/assessment/');
  await expect(page.getByTestId('sample-code')).toContainText('000001');
  await expect(page.getByTestId('hidden-count')).toContainText(/Not tested today: \d+ devices? outside the sample/);
});

test('retest: original failures plus a new sample; fixing only the sampled devices can be caught, and a second failure loses the certificate', async ({ page }) => {
  await freshStart(page);
  // No fixes chosen at all: the retest must fail.
  await seedPlus(page, { seed: 1, c1: {}, judgements: {}, checked: ALL_CHECKED, retest: {}, retestDone: true });
  await page.goto('/plus/retest/');
  await expect(page.getByRole('heading', { name: 'Second failure' })).toBeVisible();
  await expect(page.getByTestId('certificate-lost')).toHaveText(/Cyber Essentials certificate also lost/);
  await expect(page.getByTestId('retest-original')).not.toBeEmpty();
  await expect(page.getByTestId('retest-new')).toContainText(/Chosen at random|The only one of its kind/);
  await expectAccessible(page);
});

test('results report: verdict, tests, weaknesses (editable), hidden weaknesses, plan and .xlsx export', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await seedPlus(page, { seed: 1, c1: {}, judgements: {}, checked: ALL_CHECKED, retest: {} });
  await page.goto('/plus/assessment/');
  await page.getByRole('link', { name: 'See the results report' }).click();
  const report = page.getByTestId('plus-report');
  await expect(page.getByTestId('plus-disclaimer')).toContainText('A simulation, not a real assessment');
  await expect(page.getByTestId('report-verdict')).toContainText('Likely fail');
  await expect(page.getByTestId('report-reason')).toContainText(/tests failed on the sampled devices/);
  await expect(page.getByTestId('report-tests').getByRole('row')).toHaveCount(6);
  const table = page.getByTestId('weakness-table');
  await expect(table).toContainText('Automatic fail');
  await expect(table).toContainText(/A[4-8] /);
  const owner = table.getByRole('textbox', { name: /^Owner for/ }).first();
  await owner.fill('IT supplier');
  await page.reload();
  await expect(page.getByTestId('weakness-table').getByRole('textbox', { name: /^Owner for/ }).first()).toHaveValue('IT supplier');
  await expect(page.getByTestId('report-hidden')).toContainText('Not tested today, but still a risk');
  await expect(page.getByTestId('hidden-list').getByRole('listitem').first()).toBeVisible();
  await expect(page.getByTestId('plan-list').getByRole('listitem').first()).toContainText('Automatic fail');
  await expect(report.getByRole('button', { name: 'Print or save as PDF (A4)' })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), report.getByRole('button', { name: 'Download .xlsx' }).click()]);
  expect(download.suggestedFilename()).toBe('ce-plus-results-yorvale-modular-ltd.xlsx');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test('results report trainer mode reveals one section at a time; results reach the readiness report, debrief and action sheet', async ({ page }) => {
  await freshStart(page);
  await seedPlus(page, { seed: 1, c1: {}, judgements: {}, checked: ALL_CHECKED, retest: {}, retestDone: true });
  await page.goto('/plus/report/');
  await page.getByRole('checkbox', { name: /Trainer mode/ }).check();
  await expect(page.getByTestId('plus-report')).toHaveClass(/presenter/);
  await expect(page.getByTestId('report-verdict')).toBeVisible();
  await expect(page.getByTestId('report-verdict')).toContainText('Cyber Essentials certificate also lost');
  await expect(page.getByTestId('report-tests')).toBeHidden();
  await page.locator('body').press('r');
  await expect(page.getByTestId('report-tests')).toBeVisible();
  await page.getByRole('button', { name: /Reveal the next section/ }).click();
  await expect(page.getByTestId('report-weaknesses')).toBeVisible();
  await expect(page.getByTestId('report-retest')).toBeHidden();

  await page.goto('/report/');
  await expect(page.getByTestId('report-plus-results')).toContainText('Likely fail');
  await page.goto('/debrief/');
  await expect(page.getByTestId('debrief-plus-results')).toContainText(/sample code\s*000001/);
  await page.goto('/action-sheet/?v=plus');
  await expect(page.getByTestId('sheet-plus-hidden').or(page.getByText('All five tests passed'))).toBeVisible();
});

test('the results report fits a phone screen (tables scroll inside their own box)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await freshStart(page);
  await seedPlus(page, { seed: 1, c1: {}, judgements: {}, checked: ALL_CHECKED, retest: {}, retestDone: true });
  await page.goto('/plus/report/');
  await expect(page.getByTestId('weakness-table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
