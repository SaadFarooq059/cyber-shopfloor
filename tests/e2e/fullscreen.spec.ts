import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, freshStart, trackErrors } from './helpers';

const root = (page: Page) => page.getByTestId('fs-root').first();

test('factory: full screen fills the screen, keeps tools in a panel, traps focus and returns it on exit', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/company/');
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  const button = page.getByRole('button', { name: /^Full screen/ });
  await button.click();
  await expect(root(page)).toHaveAttribute('data-fs', /native|expanded/, { timeout: 10_000 });
  const exit = page.getByRole('button', { name: 'Exit full screen' });
  await expect(exit).toBeFocused();
  // The canvas resizes to fill the space beside the panel (no reload: the same 3D view stays mounted), and the whole
  // screen once the panel is hidden.
  const vp = page.viewportSize()!;
  const canvasWidth = async () => (await page.locator('[data-testid="factory-3d"] canvas').boundingBox())?.width ?? 0;
  const panelBox = (await page.locator('[data-fs-panel]').first().boundingBox())!;
  await expect.poll(canvasWidth).toBeGreaterThan((vp.width <= 640 ? vp.width : panelBox.x) - 30);
  // Tools stay available: search and layers in the panel.
  await expect(page.getByRole('combobox', { name: /Find/ })).toBeVisible();
  await page.getByRole('group', { name: 'Layers' }).getByRole('checkbox', { name: /^Network/ }).check();
  // Focus stays inside the full-screen view.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    expect(await root(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  // The panel can be hidden and shown.
  await page.getByRole('button', { name: 'Hide panel' }).click();
  await expect(page.getByRole('combobox', { name: /Find/ })).toBeHidden();
  await expect.poll(canvasWidth).toBeGreaterThan(vp.width - 10);
  await page.getByRole('button', { name: 'Show panel' }).click();
  await expect(page.getByRole('combobox', { name: /Find/ })).toBeVisible();
  await expectAccessible(page);
  await exit.click();
  await expect(root(page)).not.toHaveAttribute('data-fs', /./, { timeout: 10_000 });
  await expect(button).toBeFocused();
  // The F key toggles it too.
  await page.keyboard.press('f');
  await expect(root(page)).toHaveAttribute('data-fs', /native|expanded/, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  expect(errors).toEqual([]);
});

test('where the Fullscreen API is missing (iPhone Safari), the view expands to fill the window and Esc leaves', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { get: () => false });
  });
  await freshStart(page);
  await page.goto('/company/');
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await expect(root(page)).toHaveAttribute('data-fs', 'expanded');
  const box = await root(page).boundingBox();
  const vp = page.viewportSize()!;
  expect(Math.round(box!.width)).toBe(vp.width);
  expect(Math.round(box!.height)).toBe(vp.height);
  await page.keyboard.press('Escape');
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
});

test('scenarios play full screen: the choices stay in the panel', async ({ page }) => {
  await freshStart(page);
  await page.goto('/awareness/A1/');
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await expect(root(page)).toHaveAttribute('data-fs', /native|expanded/);
  await expect(page.getByTestId('fx-stage')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).first().click();
  await expect(page.getByRole('list', { name: 'Choices' })).toBeVisible();
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
});

test('trainer mode: Shift+F is full screen (F keeps its feedback job), the first Esc only leaves full screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'trainer mode is for the projector');
  // Expanded mode, so Esc reaches the page as it does on browsers without the Fullscreen API.
  await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { get: () => false }));
  await freshStart(page);
  await page.goto('/facilitator/');
  await page.getByRole('button', { name: 'Start session' }).click();
  await page.locator('main.presenter').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('f');
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
  await page.keyboard.press('Shift+F');
  await expect(root(page)).toHaveAttribute('data-fs', 'expanded');
  // Trainer keys still work in full screen: → moves on.
  const before = await page.locator('main.presenter').innerText();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.locator('main.presenter').innerText()).not.toBe(before);
  await page.keyboard.press('Escape');
  await expect(root(page)).not.toHaveAttribute('data-fs', /./);
  await expect(page.locator('main.presenter')).toBeVisible();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Facilitator mode' })).toBeVisible();
});

test('Module C assessment works full screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'one viewport is enough');
  await freshStart(page);
  await page.goto('/plus/assessment/');
  const begin = page.getByRole('button', { name: 'Let the assessor pick the sample' });
  if (await begin.isVisible()) await begin.click();
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await expect(root(page)).toHaveAttribute('data-fs', /native|expanded/);
  await expect(page.getByRole('group', { name: 'Tests' })).toBeVisible();
  await page.getByRole('button', { name: 'Exit full screen' }).click();
});
