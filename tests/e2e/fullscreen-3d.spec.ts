import { expect, test, type Page } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

/**
 * In full screen the Module B and C 3D views work like the factory's: dragging turns the camera, clicking a device
 * selects it (and brings its part of the panel into view), and the panel's buttons keep working. Leaving full screen
 * keeps what was chosen.
 */
const root = (page: Page) => page.getByTestId('fs-root').first();
const stage = (page: Page) => page.locator('[data-fs-scene] [data-testid="fx-stage"]').first();
const canvas = (page: Page) => page.locator('[data-fs-scene] canvas').first();
const selected = (page: Page) => page.getByTestId('fs-selected');

async function enterFullScreen(page: Page) {
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await expect(root(page)).toHaveAttribute('data-fs', /native|expanded/, { timeout: 10_000 });
  await expect(stage(page)).toHaveAttribute('data-interactive', '1');
  await expect(canvas(page)).toBeVisible({ timeout: 15_000 });
}
/** The picture once effects and camera moves have settled (two identical frames in a row). */
async function settledPicture(page: Page): Promise<Buffer> {
  await expect(stage(page)).toHaveAttribute('data-busy', '0', { timeout: 20_000 });
  let last: Buffer = Buffer.alloc(0);
  await expect
    .poll(
      async () => {
        await page.waitForTimeout(400);
        const now = await canvas(page).screenshot();
        const same = now.equals(last);
        last = now;
        return same;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  return last;
}
async function dragCamera(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.55;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 18, y + i * 4);
  await page.mouse.up();
}
/** Clicks just under a device's label in the 3D view (its hit box) until one is selected. */
async function selectSomeDevice(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  const labels = await page.locator('[data-fs-scene] [data-label^="asset:"]').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { id: e.getAttribute('data-label')!.slice(6), x: r.left + r.width / 2, y: r.bottom };
    }),
  );
  const inside = labels.filter((l) => l.x > box.x + 10 && l.x < box.x + box.width - 10 && l.y > box.y + 10 && l.y < box.y + box.height - 40);
  for (const l of inside)
    for (const dy of [14, 28, 45]) {
      await page.mouse.click(l.x, l.y + dy);
      if (await selected(page).getByText(/Selected in 3D/).isVisible()) return;
    }
  // No labelled device hit: try a grid over the picture.
  for (let gy = 0.2; gy < 0.9; gy += 0.06)
    for (let gx = 0.06; gx < 0.96; gx += 0.05) {
      await page.mouse.click(box.x + box.width * gx, box.y + box.height * gy);
      if (await selected(page).getByText(/Selected in 3D/).isVisible()) return;
    }
  throw new Error('no device could be selected by clicking');
}

test('B2 in full screen: drag turns the 3D view, clicking a device selects it, fixes still work, state kept on exit', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/essentials/controls/');
  await enterFullScreen(page);
  await expect(selected(page)).toContainText('drag to turn');
  const before = await settledPicture(page);
  await dragCamera(page);
  const after = await settledPicture(page);
  expect(after.equals(before), 'the camera moved').toBe(false);

  // The panel's controls work alongside the 3D view.
  const fix = page.locator('[data-fs-panel] input[type=radio]:not([disabled])').first();
  await fix.scrollIntoViewIfNeeded();
  await fix.check();
  await expect(page.locator('[data-fs-panel]').getByText(/^Budget used:/)).not.toContainText('Budget used: 0 of');
  await settledPicture(page);
  await selectSomeDevice(page);
  await expect(selected(page)).toContainText(/Selected in 3D: .+ · (\d+ of \d+ findings? fixed|no findings to fix here)/);
  await page.getByRole('button', { name: 'Hide panel' }).click();
  await expect(page.locator('[data-fs-panel]').getByText(/^Budget used:/)).toBeHidden();
  await page.getByRole('button', { name: 'Show panel' }).click();
  const name = (await selected(page).locator('strong').innerText()).trim();

  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
  // On the page the picture is still again (the wheel scrolls the page), and the fix is kept.
  await expect(page.locator('[data-testid="fx-stage"]').first()).not.toHaveAttribute('data-interactive', '1');
  await expect(page.locator('input[type=radio]:checked').first()).toBeAttached();
  await expect(page.getByText(/^Budget used:/)).not.toContainText('Budget used: 0 of');
  // Back in full screen, the same device is still selected.
  await enterFullScreen(page);
  await expect(selected(page)).toContainText(name);
  expect(errors).toEqual([]);
});

test('C2 in full screen: drag turns the 3D view, clicking a sampled device selects it, tests still work, state kept on exit', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/plus/assessment/');
  await page.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
  await enterFullScreen(page);
  const code = (await page.getByTestId('fs-sample-code').innerText()).match(/[0-9A-Z]{6}/)![0];
  const before = await settledPicture(page);
  await dragCamera(page);
  const after = await settledPicture(page);
  expect(after.equals(before), 'the camera moved').toBe(false);

  await settledPicture(page);
  await selectSomeDevice(page);
  await expect(selected(page)).toContainText(/Selected in 3D: .+ · (in the sample|not in the sample)/);
  // The panel's controls work: switch test, judge it, check it.
  await page.locator('[data-fs-panel]').getByRole('button', { name: /^CEP-02/ }).click();
  const rows = page.locator('[data-fs-panel] section[aria-labelledby="test-heading"] ol > li');
  for (let i = 0; i < (await rows.count()); i++) await rows.nth(i).getByText('Fail', { exact: true }).click();
  await page.locator('[data-fs-panel]').getByRole('button', { name: 'Check my answers' }).click();
  await expect(page.locator('[data-fs-panel]').getByText(/^Test result:/)).toBeVisible();
  const name = (await selected(page).locator('strong').innerText()).trim();

  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
  await expect(page.getByTestId('sample-code')).toContainText(code);
  await expect(page.getByRole('button', { name: /^CEP-02.*passed|^CEP-02.*failed/ })).toBeVisible();
  await enterFullScreen(page);
  await expect(selected(page)).toContainText(name);
  expect(errors).toEqual([]);
});
