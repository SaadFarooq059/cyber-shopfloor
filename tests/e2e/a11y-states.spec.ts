import { expect, test } from '@playwright/test';
import { expectAccessible, freshStart } from './helpers';

test('interactive states pass axe: tagging, feedback, sequence, outcome', async ({ page }) => {
  await freshStart(page);
  await page.goto('/awareness/A1/');
  await page.getByRole('button', { name: 'keep this between us', exact: true }).click();
  await expectAccessible(page); // tagger open
  await page.getByRole('group', { name: /Tag the phrase/ }).getByRole('button', { name: 'Secret' }).click();
  await page.getByRole('button', { name: 'Show the red flags' }).click();
  await expectAccessible(page); // flags highlighted
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Put the payment on hold/ }).click();
  await expectAccessible(page); // feedback shown, other choices disabled
  await page.getByRole('button', { name: 'Next step' }).click();
  await expectAccessible(page); // outcome summary

  await page.goto('/awareness/A6/');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Check the order' }).click();
  await expectAccessible(page);
});

test('factory overlay dialog and Module B feedback pass axe', async ({ page }) => {
  // Five pages (three with the 3D scene) and an axe scan on each: more than the default 30 s under a full parallel run.
  test.slow();
  await freshStart(page);
  await page.goto('/company/');
  await page.getByTestId('factory-list').getByRole('button', { name: /^Stores & Dispatch/ }).click();
  await page.getByTestId('factory-details').getByRole('button', { name: /Play A6/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');

  await page.goto('/essentials/scope/');
  await page.getByRole('group', { name: 'Welding line PLC' }).getByText('Out of scope').click();
  await page.getByRole('group', { name: 'ERP (orders, hire fleet, production)' }).getByText('Out of scope').click();
  await expectAccessible(page);
  await page.goto('/essentials/controls/');
  await page.getByRole('radio', { name: /Change the shared admin password/ }).check();
  await expectAccessible(page);
  await page.goto('/essentials/questionnaire/');
  await page.getByRole('checkbox', { name: /Assumption/ }).first().check();
  await expectAccessible(page);
});

test('dark theme passes axe colour contrast on key pages', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const route of ['/', '/awareness/A4/', '/essentials/controls/', '/debrief/', '/company/']) {
    await page.goto(route);
    await expectAccessible(page);
  }
});
