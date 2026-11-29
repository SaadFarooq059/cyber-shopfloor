import { expect, test } from '@playwright/test';
import { freshStart, trackErrors } from './helpers';

test('the Motion panel switches Factory life and Reduce motion, and remembers them', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/company/');
  const motion = page.getByRole('button', { name: 'Motion' });
  await motion.click();
  const panel = page.getByRole('group', { name: 'Motion and sound' });
  await expect(panel).toBeVisible();
  const life = panel.getByRole('checkbox', { name: /Factory life/ });
  const reduce = panel.getByRole('checkbox', { name: /Reduce motion/ });
  const sound = panel.getByRole('checkbox', { name: /Sound effects/ });
  // Sound is off by default.
  await expect(sound).not.toBeChecked();
  await expect(life).toBeFocused();

  await reduce.check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  // Reduce motion turns ambient life off (and disables the life switch).
  await expect(life).toBeDisabled();
  await expect(page.locator('[data-life]').first()).toHaveAttribute('data-life', '0');

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.reload();
  // Applied before first paint from storage.
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await page.getByRole('button', { name: 'Motion' }).click();
  await page.getByRole('checkbox', { name: /Reduce motion/ }).uncheck();
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduce');
  expect(errors).toEqual([]);
});
