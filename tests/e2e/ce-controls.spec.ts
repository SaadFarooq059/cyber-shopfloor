import { expect, test } from '@playwright/test';
import { chooseCompany, expectAccessible, expectNoHorizontalScroll, freshStart, trackErrors } from './helpers';

const CONTROLS = ['Firewalls', 'Secure configuration', 'Security update management', 'User access control', 'Malware protection'];

test('selecting a device lists the five Cyber Essentials controls; a gap jumps to the fix in B2', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Shop-floor work order PC/ }).click();
  const section = page.getByTestId('ce-controls');
  await expect(section.getByRole('heading', { name: 'Cyber Essentials controls' })).toBeVisible();
  await expect(section).toContainText('A guide to how the controls usually apply; confirm against the official requirements.');
  const items = section.getByTestId('ce-control');
  await expect(items).toHaveCount(5);
  for (const [i, name] of CONTROLS.entries()) await expect(items.nth(i).getByRole('heading', { level: 4 })).toContainText(name);
  await expect(items.nth(0)).toContainText('Danzell A4');
  await expect(items.nth(4)).toContainText('Danzell A8');
  // Shop-floor PC: everything applies, with a plain reason and things to check.
  for (let i = 0; i < 5; i++) await expect(items.nth(i)).toHaveAttribute('data-level', 'applies');
  const updates = items.nth(2);
  await expect(updates).toContainText('This PC connects to the internet, so high-risk and critical updates must be installed within 14 days');
  await expect(updates.getByText('What to check on this device')).toBeVisible();
  await expect(updates).toHaveAttribute('data-status', 'gap');
  await expect(updates.getByTestId('ce-status')).toHaveText(/Gap/);
  await updates.getByRole('link', { name: 'Fix it in Module B (B2)' }).click();
  await expect(page).toHaveURL(/\/essentials\/controls\/#fix-a-shopfloor-pc--/);
  const card = page.locator('[id^="fix-a-shopfloor-pc--"]');
  await expect(card).toBeFocused();
  await expect(card).toBeInViewport();
  expect(errors).toEqual([]);
});

test('router, cloud service and CNC machine get the right answers; "not checked" links to the readiness sheet row', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  const list = page.getByTestId('factory-list');
  const section = page.getByTestId('ce-controls');
  const level = (name: string) => section.getByTestId('ce-control').filter({ has: page.getByRole('heading', { level: 4, name: new RegExp(`^${name}`) }) });

  await list.getByRole('button', { name: /^Office internet router/ }).click();
  await expect(level('Firewalls')).toHaveAttribute('data-level', 'applies');
  await expect(level('Malware protection')).toHaveAttribute('data-level', 'notApplicable');
  await expect(level('Malware protection')).toContainText('Not applicable');

  await list.getByRole('button', { name: /^ERP/ }).click();
  await expect(page.getByTestId('ce-service-type')).toContainText('Software as a service (SaaS)');
  await expect(level('User access control')).toContainText('automatic fail');
  await expect(level('Firewalls')).toHaveAttribute('data-level', 'partly');
  await expect(level('Firewalls').getByTestId('ce-who')).toContainText('The provider');
  await expect(page.getByTestId('ce-cloud-note')).toContainText('Your organisation is always responsible');

  await list.getByRole('button', { name: /^CNC panel saw controller/ }).click();
  for (const name of CONTROLS) await expect(level(name)).toHaveAttribute('data-level', 'check');
  await expect(section).toContainText('Check with an adviser');
  await expect(section).not.toContainText(/\bApplies\b/);
  await expectAccessible(page);

  // A control with nothing recorded yet links to its row in the readiness sheet (B5).
  await list.getByRole('button', { name: /^CAD workstations/ }).click();
  const mp = level('Malware protection');
  await expect(mp).toHaveAttribute('data-status', 'notChecked');
  await mp.getByRole('link', { name: 'Check it on the readiness sheet (B5)' }).click();
  await expect(page).toHaveURL(/\/danzell\/#chk-mp-on$/);
  await expect(page.locator('#chk-mp-on')).toBeFocused();
});

test('trainer view: larger type, one control at a time with C, and it works in full screen', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Shop-floor work order PC/ }).click();
  const section = page.getByTestId('ce-controls');
  await section.getByRole('button', { name: 'Trainer view' }).click();
  await expect(section.getByRole('button', { name: 'Trainer view' })).toHaveAttribute('aria-pressed', 'true');
  await expect(section).toHaveAttribute('data-trainer', '');
  await expect(section.getByTestId('ce-control')).toHaveCount(1);
  await page.locator('body').press('c');
  await expect(section.getByTestId('ce-control')).toHaveCount(2);
  // The button reveals the next one and moves focus to it.
  await section.getByRole('button', { name: /Show next control/ }).click();
  await expect(section.getByTestId('ce-control')).toHaveCount(3);
  await expect(section.getByRole('heading', { level: 4, name: /^Security update management/ })).toBeFocused();
  // Full screen: the inspector is in the panel; C still works there.
  await page.getByRole('button', { name: /^Full screen/ }).click();
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Exit full screen' }).press('c');
  await expect(section.getByTestId('ce-control')).toHaveCount(4);
  await expect(section).toBeVisible();
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await section.getByRole('button', { name: 'Show all' }).click();
  await expect(section.getByTestId('ce-control')).toHaveCount(5);
  // Remembered for the session, and reset to the first control for the next device.
  await page.getByTestId('factory-list').getByRole('button', { name: /^Office internet router/ }).click();
  await expect(section.getByTestId('ce-control')).toHaveCount(1);
  await section.getByRole('button', { name: 'Trainer view' }).click();
  await expect(section.getByTestId('ce-control')).toHaveCount(5);
});

test('the CE controls layer shows a badge row on every device in the 2D plan', async ({ page }) => {
  await freshStart(page);
  await page.goto('/company/');
  await page.getByRole('button', { name: 'Floor plan (2D)' }).click();
  const plan = page.getByTestId('floor-plan');
  await expect(plan.getByText(/^FW. SC. SU. UA. MP.$/)).toHaveCount(0);
  await page.getByRole('group', { name: 'Layers' }).getByRole('checkbox', { name: /^CE controls/ }).check();
  await expect.poll(() => plan.getByText(/^FW. SC. SU. UA. MP.$/).count()).toBeGreaterThan(10);
  await expect(plan.getByRole('button', { name: /Shop-floor work order PC.*Cyber Essentials: Firewalls/ })).toBeVisible();
  await expect(page.getByText(/CE controls: FW Firewalls/)).toBeVisible();
});

test('your own company models and Kestrelby get the section too; works at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await freshStart(page);
  await chooseCompany(page, /Kestrelby/);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Picking handhelds/ }).click();
  const section = page.getByTestId('ce-controls');
  await expect(section.getByTestId('ce-control')).toHaveCount(5);
  await expect(section.getByTestId('ce-control').nth(0)).toHaveAttribute('data-level', 'partly');
  await expect(section).toContainText('Each handheld');
  await expectNoHorizontalScroll(page);
});
