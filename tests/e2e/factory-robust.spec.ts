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

test('a sustained low frame rate only lowers the 3D quality: the view never switches to 2D', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'one viewport is enough');
  test.slow();
  await freshStart(page);
  await page.goto('/company/?quality=high');
  const view = page.getByTestId('factory-3d');
  await expect(view).toHaveAttribute('data-life', '1');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 8 });
  // Leave it running slowly for long enough to step down through the tiers.
  await expect.poll(() => view.getAttribute('data-quality'), { timeout: 40_000, intervals: [1000] }).toBe('low');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await expect(view).toBeVisible();
  await expect(page.getByRole('button', { name: '3D view' })).toHaveAttribute('aria-pressed', 'true');
  const log = await page.evaluate(() => (window as Window & { __factoryLog?: { kind: string; reason: string }[] }).__factoryLog ?? []);
  expect(log.filter((e) => e.kind === 'view')).toEqual([]);
  expect(log.filter((e) => e.kind === 'quality').every((e) => e.reason.length > 0)).toBe(true);
});

test('when 3D can’t be recovered the floor plan is shown with "Try 3D again", and the saved choice of view is kept', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'one viewport is enough');
  test.slow();
  // Simulate a device whose GPU stops working: once the flag is set, no new WebGL context can be made.
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if ((window as Window & { __noGpu?: boolean }).__noGpu && /webgl/.test(type)) return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof orig;
  });
  await freshStart(page);
  await page.goto('/company/');
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  const lost = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="factory-3d"] canvas') as HTMLCanvasElement | null;
    const gl = (c?.getContext('webgl2') ?? c?.getContext('webgl')) as WebGLRenderingContext | null;
    const ext = gl?.getExtension('WEBGL_lose_context');
    (window as Window & { __noGpu?: boolean }).__noGpu = true;
    ext?.loseContext();
    return !!ext;
  });
  test.skip(!lost, 'WEBGL_lose_context not available in this browser');
  const notice = page.getByTestId('gl-failed');
  await expect(notice).toContainText('3D stopped working on this device. Showing the floor plan.', { timeout: 30_000 });
  await expect(page.getByRole('group', { name: /Floor plan of/ })).toBeVisible();
  // The person's own choice is still 3D: reloading on a working device shows 3D.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('css-progress-v1') ?? '{}')?.state?.view ?? null);
  expect(saved).not.toBe('2d');
  await page.evaluate(() => ((window as Window & { __noGpu?: boolean }).__noGpu = false));
  await notice.getByRole('button', { name: 'Try 3D again' }).click();
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  await expect(notice).toBeHidden();
});

test('the person’s choice of view is remembered and automatic changes never override it', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'one viewport is enough');
  await freshStart(page);
  await page.goto('/company/');
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  await page.reload();
  await expect(page.getByRole('group', { name: /Floor plan of/ })).toBeVisible();
  await page.getByRole('button', { name: '3D view' }).click();
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  await page.waitForTimeout(1500);
  // A lost context that the browser restores comes back into 3D.
  await page.evaluate(() => {
    const c = document.querySelector('[data-testid="factory-3d"] canvas') as HTMLCanvasElement | null;
    const gl = (c?.getContext('webgl2') ?? c?.getContext('webgl')) as WebGLRenderingContext | null;
    const ext = gl?.getExtension('WEBGL_lose_context');
    ext?.loseContext();
    setTimeout(() => ext?.restoreContext(), 500);
  });
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('factory-3d')).toBeVisible();
  const log = await page.evaluate(() => (window as Window & { __factoryLog?: { kind: string }[] }).__factoryLog ?? []);
  expect(log.filter((e) => e.kind === 'view')).toEqual([]);
});
