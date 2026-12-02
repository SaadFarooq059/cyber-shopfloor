import { expect, test } from '@playwright/test';
import { chooseCompany, expectAccessible, freshStart, trackErrors } from './helpers';

test('A1 plays end to end with red-flag spotting, then shows in the debrief and pre-fills the action sheet', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/awareness/A1/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('New bank details');

  // Tag a red flag.
  await page.getByRole('button', { name: 'our bank has changed', exact: true }).click();
  await page.getByRole('group', { name: /Tag the phrase/ }).getByRole('button', { name: 'Unusual' }).click();
  await expect(page.getByText('Red flags found: 1 of 4')).toBeVisible();

  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Pay it now/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Risky' })).toBeVisible();
  await expect(page.getByText('Awareness notes section 02').first()).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.locator('#step-heading')).toContainText('How it turned out');
  // Debrief points to the 1–2 most relevant official resources for this scenario (SPEC §19.4).
  const help = page.getByRole('complementary', { name: 'Official resources' });
  await expect(help.getByRole('link', { name: /report@phishing\.gov\.uk/ })).toHaveAttribute('href', 'mailto:report@phishing.gov.uk');
  await expect(help.getByRole('link', { name: /Action Fraud/ })).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('meter', { name: 'Production damage' })).toHaveAttribute('aria-valuenow', '20');

  await page.getByRole('link', { name: 'Debrief' }).first().click();
  await expect(page.getByRole('heading', { name: 'Debrief' })).toBeVisible();
  await expect(page.getByText('A risky choice made')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Recognise suspicious messages/ })).toBeVisible();

  await page.goto('/action-sheet/');
  await expect(page.getByLabel('One behaviour I will change')).toHaveValue(/through a contact I already trust/);
  expect(errors).toEqual([]);
});

test('the sequence step in A6 can be ordered with buttons only', async ({ page }) => {
  await freshStart(page);
  await page.goto('/awareness/A6/');
  await page.getByRole('button', { name: 'Next step' }).click();
  // Shown order: report, explain, stop, preserve → target stop, preserve, report, explain.
  await page.getByRole('button', { name: /Move “Stop safely.*up/ }).click();
  await page.getByRole('button', { name: /Move “Stop safely.*up/ }).click();
  await page.getByRole('button', { name: /Move “Preserve.*up/ }).click();
  await page.getByRole('button', { name: /Move “Preserve.*up/ }).click();
  await page.getByRole('button', { name: 'Check the order' }).click();
  await expect(page.getByText('All in the right order.')).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Stop using it, keep others off it/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('What happened next: contained').first()).toBeVisible();
});

test('role filter narrows the scenario list', async ({ page }) => {
  await page.goto('/awareness/');
  await expect(page.getByRole('status')).toHaveText('16 of 16 incidents');
  await page.getByRole('button', { name: 'Operator' }).click();
  await expect(page.getByRole('status')).toHaveText('4 of 16 incidents');
});

test('the Awareness page groups the 16 incidents into four tracks and marks those beyond the handout', async ({ page }) => {
  await freshStart(page);
  await page.goto('/awareness/');
  for (const t of ['Messages & money', 'People & site', 'Devices & data', 'New technology']) await expect(page.getByRole('heading', { level: 2, name: t })).toBeVisible();
  await expect(page.locator('[data-track] li')).toHaveCount(16);
  await expect(page.locator('[data-track="people"]').getByRole('heading', { name: /Right behind you at the gate/ })).toBeVisible();
  await expect(page.locator('[data-track="newtech"]').getByText('Beyond the handout').first()).toBeVisible();
  await expectAccessible(page);
});

test('A7 (a text message) plays to the end: tap the link, then report it', async ({ page }) => {
  const errors = trackErrors(page);
  await freshStart(page);
  await page.goto('/awareness/A7/');
  await expect(page.locator('[data-channel="sms"]')).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Tap the link/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: /Close it and tell IT/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.locator('#step-heading')).toContainText('How it turned out');
  await expect(page.getByText('A slip, caught early')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [id, best] of [
  ['A8', /call straight back/],
  ['A10', /Politely ask him to sign in/],
  ['A15', /Don't put customer or pricing information/],
] as const) {
  test(`${id} plays to the best outcome on the second company model too`, async ({ page }) => {
    await freshStart(page);
    await page.goto('/');
    await chooseCompany(page, /Kestrelby/);
    await page.goto(`/awareness/${id}/`);
    await expect(page.locator('#main')).not.toContainText('{{');
    await page.getByRole('button', { name: 'Next step' }).click();
    await page.getByRole('button', { name: best }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Best choice' })).toBeVisible();
    await page.getByRole('button', { name: 'Next step' }).click();
    await expect(page.locator('#step-heading')).toContainText('How it turned out');
  });
}
