import { expect, test } from '@playwright/test';
import { expectAccessible, freshStart, trackErrors } from './helpers';

const A1_DONE = {
  A1: { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c3' }, { type: 'next' }, { type: 'choose', choiceId: 'c5' }], flagTags: {}, completedAt: '2026-11-23T10:00:00Z' },
};

async function seedFinishedA1(page: import('@playwright/test').Page) {
  await page.addInitScript((awareness) => {
    try {
      localStorage.setItem(
        'css-progress-v1',
        JSON.stringify({ state: { companyId: 'yorvale', learnerName: '', view: '2d', playlist: [], byCompany: { yorvale: { awareness, scope: {}, fixes: {}, questionnaire: {}, sheets: {} } } }, version: 2 }),
      );
      localStorage.setItem('css-tour-seen', '1');
    } catch {}
  }, A1_DONE);
}

test('first visit: the guided tour steps through the site and can be skipped; it is not offered again', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page, { tour: true });
  await page.goto('/company/');
  const tour = page.getByTestId('guided-tour');
  await expect(tour).toBeVisible();
  await expect(tour).toContainText('Welcome to Yorvale Modular Ltd');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Sales, Hire & Finance Office');
  // The tour selects the area it talks about.
  await expect(page.getByTestId('factory-details')).toContainText('Sales, Hire & Finance Office');
  await tour.getByRole('button', { name: 'Skip tour' }).click();
  await expect(tour).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Take the tour' })).toBeVisible();
  await expect(page.getByTestId('guided-tour')).toBeHidden();
  expect(errors).toEqual([]);
});

test('search finds a device, selects it and the inspector shows its connections, scope and findings', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  const box = page.getByRole('combobox', { name: /Find a device/ });
  await box.fill('router');
  await expect(page.getByRole('option', { name: /Office internet router/ })).toBeVisible();
  await box.press('ArrowDown');
  await box.press('Enter');
  const details = page.getByTestId('factory-details');
  await expect(details).toContainText('Office internet router / firewall');
  await box.fill('cnc');
  await box.press('Enter');
  await expect(details).toContainText('CNC panel saw controller');
  await expect(details).toContainText('Connects to');
  await expect(details).toContainText('the router');
  await expect(details).toContainText('Scope');
  await box.fill('zzzz');
  await expect(page.getByText('Nothing called “zzzz”.')).toBeVisible();
  // Back to the top first: scrolled, the sticky site header sits over the toolbar and axe counts that as overlap.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectAccessible(page);
});

test('risk overlay tints areas with a pattern and a written level in the 2D plan', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  const plan = page.getByTestId('floor-plan');
  await expect(plan.locator('[data-risk]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Risk overlay' }).click();
  await expect(page.getByRole('button', { name: 'Risk overlay' })).toHaveAttribute('aria-pressed', 'true');
  await expect(plan.locator('[data-risk]').first()).toBeAttached();
  await expect(plan).toContainText(/(High|Medium|Low) risk/);
});

test('incident replay: a finished scenario replays with play, pause and a scrubber; the 2D plan follows it', async ({ page }) => {
  const errors = trackErrors(page);
  await seedFinishedA1(page);
  await page.goto('/company/');
  await page.getByLabel('Replay a finished incident').selectOption('A1');
  const replay = page.getByTestId('replay');
  await expect(replay).toContainText('A1: New bank details');
  await expect(replay).toContainText('0:00 /');
  await page.getByLabel('Replay position').fill('5');
  await expect(replay.getByRole('list', { name: 'What happened so far' })).toContainText(/fraudster|email/i);
  // Effects light the cables between the things involved, in the plan too.
  await expect(page.getByTestId('floor-plan').locator('[data-route]').first()).toBeAttached();
  await replay.getByRole('button', { name: /Play/ }).click();
  await expect(replay.getByRole('button', { name: 'Pause' })).toBeVisible();
  await replay.getByRole('button', { name: 'Pause' }).click();
  await replay.getByRole('button', { name: 'Close replay' }).click();
  await expect(replay).toBeHidden();
  expect(errors).toEqual([]);
});

test('snapshot downloads a PNG of the plan', async ({ page }) => {
  await seedFinishedA1(page);
  await page.goto('/company/');
  await expect(page.getByTestId('floor-plan').locator('[data-asset]').first()).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save snapshot (PNG)' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^yorvale-plan-\d{4}-\d{2}-\d{2}\.png$/);
});

test('the readiness report includes a factory snapshot with status shapes', async ({ page }) => {
  await seedFinishedA1(page);
  await page.goto('/report/');
  const fig = page.getByTestId('report-factory');
  await expect(fig).toBeVisible();
  await expect(fig).toContainText('Factory snapshot');
  await expect(fig.locator('svg')).toBeVisible();
});
