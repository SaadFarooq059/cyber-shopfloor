import { expect, test } from '@playwright/test';
import { chooseCompany, expectAccessible, freshStart, trackErrors } from './helpers';

test('the factory side list works by keyboard and opens a scenario overlay from its zone', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/company/');
  const list = page.getByTestId('factory-list');
  const zone = list.getByRole('button', { name: /^Production Floor/ });
  await zone.focus();
  await page.keyboard.press('Enter');
  await expect(zone).toHaveAttribute('aria-pressed', 'true');
  const details = page.getByTestId('factory-details');
  await expect(details.getByRole('heading', { name: 'Production Floor' })).toBeVisible();

  const play = details.getByRole('button', { name: /Play A4/ });
  await play.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 2, name: /machine program/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test('selecting an asset shows its details; Simple view shows the 2D plan and is remembered', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^CNC panel saw controller/ }).click();
  const details = page.getByTestId('factory-details');
  await expect(details).toContainText('Operational technology');
  await expect(details).toContainText('Check / seek advice');
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  await expect(page.getByRole('group', { name: /Floor plan of Yorvale/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('group', { name: /Floor plan of Yorvale/ })).toBeVisible();
});

test('layers: connections are hidden by default, shown by their layer or for the selection, in the 2D plan', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  const plan = page.getByTestId('floor-plan');
  await expect(plan.locator('[data-asset]').first()).toBeVisible();
  await expect(plan.locator('[data-route]')).toHaveCount(0);
  // Supplier vans are always parked in their bays; only their access lines wait for the layer.
  await expect(plan.getByRole('button', { name: /supplier van$/ }).first()).toBeVisible();
  const layers = page.getByRole('group', { name: 'Layers' });
  await expect(layers.getByRole('checkbox', { name: /^Areas/ })).toBeChecked();
  await expect(layers.getByRole('checkbox', { name: /^Network/ })).not.toBeChecked();
  // Selecting a device shows only its own connections.
  await page.getByTestId('factory-list').getByRole('button', { name: /^CNC panel saw controller/ }).click();
  await expect(plan.locator('[data-route]')).not.toHaveCount(0);
  const forSelection = await plan.locator('[data-route]').count();
  await page.getByRole('button', { name: 'Show whole site' }).click();
  await layers.getByRole('checkbox', { name: /^Network/ }).check();
  await expect.poll(() => plan.locator('[data-route="network"]').count()).toBeGreaterThan(forSelection);
  await expect(plan.locator('[data-marker="Internet"]')).toBeVisible();
  await layers.getByRole('checkbox', { name: /^Suppliers/ }).check();
  await expect(plan.locator('[data-route="supplier"]').first()).toBeAttached();
  await expect(plan.locator('[data-marker="Site entrance"]')).toBeVisible();
  // People show initials, and their name on keyboard focus.
  await layers.getByRole('checkbox', { name: /^Network/ }).uncheck();
  const person = plan.getByRole('button', { name: /CNC Operator/ });
  await person.focus();
  await expect(plan.locator('[data-label^="p:"]')).toContainText('CNC Operator');
  await expectAccessible(page);
});

test('a risky run marks assets as compromised in the factory list', async ({ page }) => {
  await freshStart(page);
  await page.goto('/awareness/A4/');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Carry on: it probably/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Clear the error/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.goto('/company/');
  await expect(page.getByTestId('factory-list').getByRole('button', { name: /CNC panel saw controller/ })).toContainText('Compromised');
});

test('the second company model loads with no code changes', async ({ page }) => {
  await freshStart(page);
  await chooseCompany(page, /Kestrelby Foods/);
  await page.goto('/company/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kestrelby Foods Ltd');
  await expect(page.getByTestId('factory-list')).toContainText('Tunnel oven line controller');
  await page.goto('/awareness/A5/');
  await expect(page.getByText(/Halvard Bakery Systems support/).first()).toBeVisible();
});

test('with reduced motion the scenario overlay opens straight away', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Production Floor/ }).click();
  await page.waitForLoadState('networkidle'); // the player loads while the learner reads the area details
  await page.getByTestId('factory-details').getByRole('button', { name: /Play A5/ }).click();
  // Without reduced motion the dialog waits 700 ms for the camera flight; with it, it must open sooner.
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 600 });
});

test('Esc in the red-flag menu closes only the menu, not the scenario dialog', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Production Floor/ }).click();
  await page.getByTestId('factory-details').getByRole('button', { name: /Play A5/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'right now', exact: true }).click();
  await expect(dialog.getByRole('group', { name: /Tag the phrase/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('group', { name: /Tag the phrase/ })).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'right now', exact: true })).toBeFocused();
});

test('cloud zone: one cloud pictogram with a tile per service, a home-working tile, and lines along the cloud (2D)', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  const plan = page.getByTestId('floor-plan');
  const cloud = plan.locator('[data-cloud]');
  await expect(cloud.locator(':scope > path')).toHaveCount(1);
  for (const name of ['Email & office suite (cloud)', 'ERP (orders, hire fleet, production)', 'Customer hire portal']) await expect(plan.getByRole('button', { name: new RegExp(`^${name.replace(/[()]/g, '\\$&')}, Cloud`) })).toBeVisible();
  await expect(plan.getByRole('img', { name: /^Home and mobile working: .*Sales & hire laptops/ })).toBeVisible();
  // Selecting a service shows its line: one trunk from the router, then along the cloud to its tile.
  await plan.getByRole('button', { name: /^ERP/ }).click();
  await expect(plan.locator('[data-route="cloud"]')).toHaveCount(1);
  await expectAccessible(page);
});

test('cloud zone in 3D: the services can be selected from the list and the camera flies to the cloud', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Cloud & Remote Working/ }).click();
  await expect(page.getByTestId('factory-details').getByRole('heading', { name: 'Cloud & Remote Working' })).toBeVisible();
  await page.getByTestId('factory-list').getByRole('button', { name: /^ERP/ }).click();
  await expect(page.getByTestId('factory-details')).toContainText('ERP (orders, hire fleet, production)');
  expect(errors).toEqual([]);
});
