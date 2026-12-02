import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

/** Plays A6 to the decision and picks "try to fix it yourself". */
async function a6Risky(page: import('@playwright/test').Page) {
  await page.goto('/awareness/A6/');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Check the order' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Try to fix it yourself/ }).click();
}

test('A6: every effect is written down and announced as it happens', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/awareness/A6/');
  const live = page.getByTestId('fx-live');
  await expect(live).toHaveAttribute('aria-live', 'polite');
  await expect(live).toContainText('ransom message');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Check the order' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Try to fix it yourself/ }).click();
  // The infection spreads hop by hop, then screens lock one by one, then the line stops.
  await expect(live).toContainText(/Infection spread to/, { timeout: 8000 });
  await expect(live).toContainText(/Screen locked on/, { timeout: 12000 });
  await expect(live).toContainText(/line slows and stops/, { timeout: 20000 });
  await expect(page.getByTestId('fx-log')).toContainText('line slows and stops');
  expect(errors).toEqual([]);
});

test('Reduce motion: effects become instant state changes with the same words', async ({ page }) => {
  await freshStart(page);
  await page.evaluate(() => localStorage.setItem('css-motion', JSON.stringify({ reduce: true })));
  await a6Risky(page);
  // Everything lands at once instead of over ~15 seconds.
  await expect(page.getByTestId('fx-live')).toContainText(/line slows and stops/, { timeout: 2000 });
  await expect(page.getByTestId('fx-stage')).toHaveAttribute('data-busy', '0');
});

test('Trainer mode: → waits for the effect on screen to finish before the next step', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'projector check');
  await freshStart(page);
  await page.goto('/facilitator/');
  await page.getByRole('button', { name: /^All 16 scenarios/ }).click();
  for (const id of ['A1', 'A2', 'A3', 'A4', 'A5', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16']) await page.getByRole('checkbox', { name: new RegExp(`^${id} `) }).uncheck();
  await expect(page.getByRole('heading', { name: /Playlist \(1\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start session' }).click();
  const heading = page.locator('#step-heading');
  await expect(heading).toContainText('What happens');
  // The ransom screen is still locking: → is held.
  await expect(page.getByTestId('fx-stage')).toHaveAttribute('data-busy', '1', { timeout: 8000 });
  await expect(page.getByText('Effect playing…')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(heading).toContainText('What happens');
  // Once it has finished, → moves on.
  await expect(page.getByTestId('fx-stage')).toHaveAttribute('data-busy', '0', { timeout: 8000 });
  await page.keyboard.press('ArrowRight');
  await expect(heading).toContainText('Before you act');
});

test('Facilitator waiting screen: auto-tour switch follows the Motion setting', async ({ page }) => {
  await freshStart(page);
  await page.goto('/facilitator/');
  const tour = page.getByRole('checkbox', { name: /Auto-tour when idle/ });
  await expect(tour).not.toBeChecked();
  await tour.check();
  await page.getByRole('button', { name: 'Motion' }).click();
  await expect(page.getByRole('group', { name: 'Motion and sound' }).getByRole('checkbox', { name: /Auto-tour when idle/ })).toBeChecked();
});
