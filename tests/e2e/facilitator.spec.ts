import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

test('a 4-scenario playlist runs on a projector without a mouse (SPEC §13 M5)', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'projector check');
  const errors = trackErrors(page);
  // Keyboard flow only: effects are instant, so → never has to wait for one (trainer timing is tested in fx.spec.ts).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freshStart(page);
  await page.goto('/facilitator/');
  // The original four (A1, A4, A5, A6): the newer incidents come out first, then A2 and A3 by keyboard.
  for (const id of ['A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16']) await page.getByRole('checkbox', { name: new RegExp(`^${id} `) }).uncheck();
  for (const id of ['A2', 'A3']) {
    await page.getByRole('checkbox', { name: new RegExp(`^${id} `) }).focus();
    await page.keyboard.press('Space');
  }
  await expect(page.getByRole('heading', { name: /Playlist \(4\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start session' }).focus();
  await page.keyboard.press('Enter');

  const key = async (...keys: string[]) => {
    for (const k of keys) await page.keyboard.press(k);
  };
  const toolbar = page.getByRole('toolbar', { name: 'Presenter controls' });
  const heading = page.locator('#step-heading');

  await expect(toolbar).toContainText('Scenario 1 of 4');
  await key('r');
  await expect(page.getByText('Red flags found: 0 of 4')).toBeVisible();
  await key('ArrowRight', '1', 'f');
  await expect(page.getByRole('status').filter({ hasText: 'Best choice' })).toBeVisible();
  await key('ArrowRight');
  await expect(heading).toContainText('How it turned out');
  await key('ArrowRight');

  await expect(toolbar).toContainText('Scenario 2 of 4'); // A4
  await key('ArrowRight', '1', 'ArrowRight', 'ArrowRight', '1', 'ArrowRight');
  await expect(heading).toContainText('How it turned out');
  await key('ArrowLeft');
  await expect(heading).toContainText('What do you suggest?');
  await key('1', 'ArrowRight', 'ArrowRight');

  await expect(toolbar).toContainText('Scenario 3 of 4'); // A5
  await key('ArrowRight', '1', 'ArrowRight', 'ArrowRight', '1', 'ArrowRight', '1', 'ArrowRight');
  await expect(heading).toContainText('How it turned out');
  await key('t');
  await expect(toolbar.getByRole('button', { name: 'Start timer (T)' })).toBeVisible();
  await key('ArrowRight');

  await expect(toolbar).toContainText('Scenario 4 of 4'); // A6
  await key('ArrowRight', 'ArrowRight', 'ArrowRight', '1', 'ArrowRight');
  await expect(heading).toContainText('How it turned out');
  await key('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Session summary' })).toBeVisible();
  await expect(page.getByText('Group chose:')).toHaveCount(7);
  expect(errors).toEqual([]);
});

test('presenter body text is at least 24px', async ({ page }) => {
  await freshStart(page);
  await page.goto('/facilitator/');
  await page.getByRole('button', { name: 'Start session' }).click();
  const size = await page.locator('main.presenter').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(24);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Facilitator mode' })).toBeVisible();
});
