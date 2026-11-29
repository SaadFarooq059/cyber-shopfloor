import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalScroll, trackErrors, trackExternalRequests } from './helpers';

const ROUTES = [
  '/',
  '/company/',
  '/awareness/',
  '/awareness/A1/',
  '/awareness/A2/',
  '/awareness/A3/',
  '/awareness/A4/',
  '/awareness/A5/',
  '/awareness/A6/',
  '/essentials/',
  '/essentials/scope/',
  '/essentials/controls/',
  '/essentials/questionnaire/',
  '/action-sheet/',
  '/action-sheet/?v=essentials',
  '/plus/',
  '/plus/prepare/',
  '/plus/assessment/',
  '/plus/retest/',
  '/action-sheet/?v=plus',
  '/debrief/',
  '/facilitator/',
  '/about/',
  '/my-company/',
  '/my-company/readiness/',
  '/report/',
  '/danzell/',
  '/resources/',
];

for (const route of ROUTES) {
  test(`${route} loads, has one h1, no errors, no sideways scroll, passes axe`, async ({ page, baseURL }) => {
    const errors = trackErrors(page);
    const external = trackExternalRequests(page, baseURL as string);
    await page.goto(route);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    if (route === '/company/') await expect(page.getByTestId('factory-canvas').locator('canvas, svg').first()).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
    expect(errors).toEqual([]);
    expect(external, 'requests to other sites').toEqual([]);
  });
}

test('the disclaimer is on the landing page, Module B intro and both action sheets', async ({ page }) => {
  for (const route of ['/', '/essentials/', '/action-sheet/', '/action-sheet/?v=essentials']) {
    await page.goto(route);
    await expect(page.getByRole('complementary', { name: 'Disclaimer' })).toContainText('fictional company');
  }
});

test('skip link is the first keyboard stop and moves focus to main', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('no unapproved logo is shown anywhere', async ({ page }) => {
  for (const route of ['/', '/about/', '/action-sheet/']) {
    await page.goto(route);
    await expect(page.locator('img[src*="/brand/"]')).toHaveCount(0);
  }
});

test('unknown pages show a helpful 404', async ({ page }) => {
  const res = await page.goto('/no-such-page/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
