import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

test('the user’s own uploaded company works in the 3D view and the 2D plan', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/my-company/');
  await page.getByLabel('Choose the exported file').setInputFiles('tests/fixtures/own-company.json');
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByTestId('own-record')).toHaveCount(1);
  // Saving selects the new model straight away.
  await expect(page.getByTestId('own-record')).toContainText('Selected');
  await page.goto('/company/');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Yorvale Modular Ltd');
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  await expect(page.getByTestId('floor-plan').locator('[data-asset]').first()).toBeVisible();
  await page.getByRole('group', { name: 'Layers' }).getByRole('checkbox', { name: /^Network/ }).check();
  await expect(page.getByTestId('floor-plan').locator('[data-route]').first()).toBeAttached();
  expect(errors).toEqual([]);
});

test('3D view: keyboard moves the camera, the window can resize, and a lost WebGL context recovers without a reload', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'one viewport is enough');
  const errors = trackErrors(page);
  await freshStart(page);
  await page.addInitScript(() => localStorage.setItem('css-progress-v1', JSON.stringify({ state: { view: '3d' }, version: 2 })));
  await page.goto('/company/');
  const view = page.getByTestId('factory-3d');
  await expect(view).toBeVisible();
  const target = page.getByTestId('minimap').locator('[data-target]');
  await expect(target).toBeAttached({ timeout: 15000 });
  const before = await target.getAttribute('data-target');
  await view.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('d');
  await expect.poll(() => target.getAttribute('data-target'), { timeout: 8000 }).not.toBe(before);

  await page.setViewportSize({ width: 900, height: 700 });
  await expect(view.locator('canvas')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });

  // Lose the context the way a GPU reset would, then let the browser restore it.
  const lost = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="factory-3d"] canvas') as HTMLCanvasElement | null;
    const gl = (c?.getContext('webgl2') ?? c?.getContext('webgl')) as WebGLRenderingContext | null;
    const ext = gl?.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    (window as unknown as { __restore: () => void }).__restore = () => ext.restoreContext();
    return true;
  });
  test.skip(!lost, 'WEBGL_lose_context not available in this browser');
  await expect(page.getByText('The 3D view paused while the graphics restarted')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __restore: () => void }).__restore());
  await expect(page.getByText('The 3D view paused while the graphics restarted')).toBeHidden();
  await expect(view.locator('canvas')).toBeVisible();
  expect(errors.filter((e) => !/context lost|CONTEXT_LOST/i.test(e))).toEqual([]);
});
