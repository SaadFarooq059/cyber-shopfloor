import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectAccessible, freshStart, trackErrors } from './helpers';

/**
 * Modules B and C are playable in full screen (native Fullscreen API and the expanded-window fallback): the panel's
 * controls are visible and clickable, the 3D scene fills the space beside the panel, the page behind doesn't scroll,
 * state survives entering and leaving, and Module C keeps full screen from the assessment to the retest and report.
 */
const root = (page: Page) => page.getByTestId('fs-root').first();
const panel = (page: Page) => page.locator('[data-fs-panel]').first();
const ALL4 = { 'CEP-01': true, 'CEP-02': true, 'CEP-03': true, 'CEP-04': true };

async function seedPlus(page: Page, plus: Record<string, unknown>) {
  await page.evaluate((p) => {
    const empty = { awareness: {}, scope: {}, fixes: {}, questionnaire: {}, sheets: {} };
    localStorage.setItem('css-progress-v1', JSON.stringify({ state: { companyId: 'yorvale', learnerName: '', view: '2d', playlist: [], byCompany: { yorvale: { ...empty, plus: p } } }, version: 2 }));
  }, plus);
}
const noFullscreenApi = (page: Page) => page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { get: () => false }));

async function enter(page: Page, mode: RegExp = /native|expanded/) {
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await expect(root(page)).toHaveAttribute('data-fs', mode, { timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeFocused();
}
/** Fully inside the screen and the topmost thing at its centre, so a click reaches it. */
async function expectOnTop(l: Locator) {
  await l.scrollIntoViewIfNeeded();
  await expect(l).toBeInViewport({ ratio: 0.99 });
  expect(
    await l.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && (el === hit || el.contains(hit));
    }),
  ).toBe(true);
}
/** The scene fills the space beside (or, on phones, above) the panel. */
async function expectSceneFills(page: Page) {
  const vp = page.viewportSize()!;
  const p = (await panel(page).boundingBox())!;
  await expect
    .poll(async () => {
      const c = await page.locator('[data-fs-scene] canvas, [data-fs-scene] [data-testid="fx-stage"]').first().boundingBox();
      if (!c) return 'none';
      return vp.width <= 640 ? c.width >= vp.width - 2 && c.y + c.height <= p.y + 2 && c.height > vp.height * 0.25 : c.x <= 1 && c.x + c.width <= p.x + 2 && c.width >= p.x - 30 && c.height > vp.height * 0.6;
    })
    .toBe(true);
}
/**
 * The page behind stays put however much the panel scrolls. (Headless Chromium doesn't scroll on the mouse wheel in
 * native full screen, with or without this app, so there the panel is scrolled directly.)
 */
async function expectPageLocked(page: Page) {
  const p = (await panel(page).boundingBox())!;
  const native = (await root(page).getAttribute('data-fs')) === 'native';
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
  await expect
    .poll(async () => {
      if (native) await panel(page).evaluate((el) => el.scrollBy(0, 1500));
      else await page.mouse.wheel(0, 1500);
      return panel(page).evaluate((el) => el.scrollTop);
    })
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
  await panel(page).evaluate((el) => el.scrollTo(0, 0));
}

for (const fallback of [false, true]) {
  const how = fallback ? 'expanded window' : 'full screen';

  test(`B1 scope in ${how}: place a device, status in sight, page locked, answer kept on exit`, async ({ page }) => {
    const errors = trackErrors(page);
    if (fallback) await noFullscreenApi(page);
    await freshStart(page);
    await page.goto('/essentials/scope/');
    await enter(page, fallback ? /expanded/ : /native/);
    const status = panel(page).getByRole('status').first();
    await expectOnTop(status);
    await expectSceneFills(page);
    const first = panel(page).locator('fieldset').first();
    await first.getByText('In scope', { exact: true }).click();
    await expect(status).toContainText('Placed 1 of');
    await expectPageLocked(page);
    // Leave the way the browser does (Esc in native full screen; Esc in the expanded view).
    if (fallback) await page.keyboard.press('Escape');
    else await page.evaluate(() => document.exitFullscreen());
    await expect(root(page)).not.toHaveAttribute('data-fs', /./);
    await expect(page.getByRole('button', { name: /^Full screen/ })).toBeFocused();
    await expect(page.getByRole('status').first()).toContainText('Placed 1 of');
    await expect(first.getByRole('radio', { name: 'In scope' })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
    expect(errors).toEqual([]);
  });

  test(`B2 fixes in ${how}: budget and readiness in sight, apply a fix, state kept on exit`, async ({ page }) => {
    const errors = trackErrors(page);
    if (fallback) await noFullscreenApi(page);
    await freshStart(page);
    await page.goto('/essentials/controls/');
    await enter(page, fallback ? /expanded/ : /native/);
    const budget = panel(page).getByText(/^Budget used:/);
    await expectOnTop(budget);
    await expect(budget).toContainText('Budget used: 0 of');
    await expectOnTop(page.locator('#readiness-heading'));
    await expectSceneFills(page);
    const fix = panel(page).getByRole('radio').first();
    await fix.scrollIntoViewIfNeeded();
    await fix.check();
    await expect(budget).not.toContainText('Budget used: 0 of');
    // The budget stays in sight while the findings scroll.
    await expectOnTop(budget);
    // The figures tick up; wait until they settle (a whole number, the same twice in a row).
    let spent = '';
    await expect
      .poll(async () => {
        await page.waitForTimeout(500);
        const now = (await budget.innerText()).replace(/\s+/g, ' ').trim();
        const done = /^Budget used: \d+ of \d+ points/.test(now) && now === spent;
        spent = now;
        return done;
      })
      .toBe(true);
    await expectPageLocked(page);
    await page.getByRole('button', { name: 'Hide panel' }).click();
    await expect(budget).toBeHidden();
    await page.getByRole('button', { name: 'Show panel' }).click();
    await page.getByRole('button', { name: 'Exit full screen' }).click();
    await expect(root(page)).not.toHaveAttribute('data-fs', /./);
    await expect.poll(async () => (await page.getByText(/^Budget used:/).innerText()).replace(/\s+/g, ' ').trim()).toBe(spent);
    await expect(page.getByRole('radio').first()).toBeChecked();
    if (!fallback) await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('C2 in full screen: the sample code is in sight, a test is run and checked, re-roll works, state kept on exit', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/plus/assessment/');
  await page.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
  await enter(page);
  const code = page.getByTestId('fs-sample-code');
  await expectOnTop(code);
  const before = (await code.innerText()).match(/[0-9A-Z]{6}/)![0];
  await expectSceneFills(page);
  await expectOnTop(panel(page).getByRole('group', { name: 'Tests' }));
  const rows = panel(page).locator('section[aria-labelledby="test-heading"] ol > li');
  const n = await rows.count();
  for (let i = 0; i < n; i++) await rows.nth(i).getByText('Fail', { exact: true }).click();
  const check = panel(page).getByRole('button', { name: 'Check my answers' });
  await expectOnTop(check);
  await check.click();
  await expect(panel(page).getByText(/^Test result:/)).toBeVisible();
  // The sample list scrolls in its own box, and the code form works in full screen.
  await expectOnTop(panel(page).getByTestId('sample-code'));
  await panel(page).getByRole('button', { name: 'Re-roll sample' }).click();
  await expect(code).not.toContainText(before);
  await panel(page).getByLabel('Replay a sample code').fill(before);
  await panel(page).getByRole('button', { name: 'Use this code' }).click();
  await expect(code).toContainText(before);
  await expect(root(page)).toHaveAttribute('data-fs', /native|expanded/);
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
  await expect(page.getByTestId('sample-code')).toContainText(before);
  expect(errors).toEqual([]);
});

test('Module C stays full screen from the last test to the results report, the retest and back; leaving Module C ends it', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'one viewport is enough for the walk-through');
  const errors = trackErrors(page);
  await freshStart(page);
  await seedPlus(page, { seed: 1, c1: {}, judgements: {}, checked: ALL4, retest: {} });
  await page.goto('/plus/assessment/');
  await expect(page.getByTestId('sample-code')).toContainText('000001');
  await enter(page, /native/);
  await panel(page).getByRole('button', { name: /^CEP-05/ }).click();
  const rows = panel(page).locator('section[aria-labelledby="test-heading"] ol > li');
  for (let i = 0; i < (await rows.count()); i++) await rows.nth(i).getByText('Pass', { exact: true }).click();
  await panel(page).getByRole('button', { name: 'Check my answers' }).click();
  await expectOnTop(panel(page).getByRole('heading', { name: /tests failed|All five tests passed/ }));

  // The results report opens in full screen.
  await panel(page).getByRole('link', { name: 'See the results report' }).click();
  await expect(page.getByTestId('report-verdict')).toBeVisible();
  await expect(root(page)).toHaveAttribute('data-fs', 'native');
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeFocused();
  await expectOnTop(page.getByTestId('report-verdict'));
  await expectOnTop(panel(page).getByRole('button', { name: 'Download .xlsx' }));
  await expectAccessible(page);

  // On to the retest, still full screen: choose fixes, call the assessor back, see the result.
  await panel(page).getByRole('link', { name: /Next: C3/ }).click();
  await expect(page.getByRole('heading', { name: 'Fix the failures and face the retest' })).toBeAttached();
  await expect(root(page)).toHaveAttribute('data-fs', 'native');
  const sets = panel(page).locator('ol fieldset');
  for (let i = 0; i < (await sets.count()); i++) await sets.nth(i).locator('input[type=radio]:not([disabled])').first().check();
  const call = panel(page).getByRole('button', { name: 'Call the assessor back for the retest' });
  await expectOnTop(call);
  await call.click();
  await expect(panel(page).getByRole('heading', { name: /Cyber Essentials Plus awarded|Second failure/ })).toBeVisible();
  await expectSceneFills(page);
  await panel(page).getByRole('link', { name: 'See the results report' }).click();
  await expect(page.getByTestId('report-retest')).toBeVisible();
  await expect(root(page)).toHaveAttribute('data-fs', 'native');

  // Exit from the report: back to the normal page, with the browser out of full screen.
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await expect(page.getByRole('button', { name: /^Full screen/ })).toBeFocused();

  // A link to a page without full screen ends it.
  await enter(page, /native/);
  await panel(page).getByRole('link', { name: 'Plus action sheet' }).click();
  await expect(page).toHaveURL(/action-sheet/);
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement), { timeout: 5000 }).toBe(false);
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  expect(errors).toEqual([]);
});
