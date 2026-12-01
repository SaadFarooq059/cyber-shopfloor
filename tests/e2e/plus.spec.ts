import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, freshStart, trackErrors } from './helpers';

const TESTS = ['CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05'];

/** Judges every finding in every test as "Fail" and checks each test. */
async function runAssessment(page: Page) {
  await page.goto('/plus/assessment/');
  await page.getByRole('button', { name: 'Let the assessor pick the sample' }).click();
  await expect(page.getByRole('heading', { name: /The assessor’s sample/ })).toBeVisible();
  for (const t of TESTS) {
    await page.getByRole('group', { name: 'Tests' }).getByRole('button', { name: new RegExp(t) }).click();
    for (const label of await page.locator('#main fieldset label', { hasText: /^Fail$/ }).all()) await label.click();
    await page.getByRole('button', { name: 'Check my answers' }).click();
    await expect(page.getByText(/Test result:/)).toBeVisible();
  }
}

test('Module C: C1 feedback, C2 judgements, and a sample-only fix loses the certificate at the retest', async ({ page }) => {
  // The whole module end to end, with the 3D scene re-rendering at every step: allow more than the default 30 s.
  test.slow();
  const errors = trackErrors(page);
  await freshStart(page);

  await page.goto('/plus/');
  await expect(page.getByRole('heading', { level: 1, name: 'Cyber Essentials Plus' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Disclaimer' })).toBeVisible();
  await expect(page.getByText(/The assessor chooses the sample of devices, not you/)).toBeVisible();

  await page.goto('/plus/prepare/');
  await page.getByRole('radio', { name: /Update the devices we think they'll pick/ }).check();
  await expect(page.getByText(/The assessor chooses the sample, not you/)).toBeVisible();
  await expectAccessible(page);

  await runAssessment(page);
  await expect(page.getByRole('heading', { name: /of 5 tests failed/ })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/plus/retest/');
  // Fix only what the assessor saw, where that option exists; the best fix elsewhere.
  for (const fs of await page.locator('#main ol fieldset').all()) {
    const sampleOnly = fs.getByRole('radio', { name: /sampled|that failed/ });
    if (await sampleOnly.count()) await sampleOnly.check();
    else await fs.getByRole('radio').first().check();
  }
  await page.getByRole('button', { name: 'Call the assessor back for the retest' }).click();
  await expect(page.getByRole('heading', { name: 'Second failure' })).toBeVisible();
  await expect(page.getByTestId('fx-live')).toContainText('new random sample for the retest', { timeout: 8000 });
  await expect(page.getByText(/Cyber Essentials certificate goes too/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /New random sample/ })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/action-sheet/?v=plus');
  await expect(page.getByRole('heading', { level: 1, name: 'Cyber Essentials Plus action sheet' })).toBeVisible();
  await expect(page.getByText(/failed$/).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /IASME/ })).toBeVisible();

  await page.goto('/debrief/');
  await expect(page.getByRole('heading', { name: 'Module C: Cyber Essentials Plus' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Module C results follow Module B: fixing the MFA finding makes CEP-04 pass for that service', async ({ page }) => {
  await freshStart(page);
  await page.goto('/essentials/controls/');
  await page.getByRole('button', { name: /Cloud & Remote Working/ }).click();
  await page.getByRole('radio', { name: /Enforce MFA for every user account/ }).first().check();
  await page.goto('/plus/assessment/');
  // A sample code whose sample includes the email service (MFA is checked on the sampled cloud services).
  await page.getByLabel('Replay a sample code').fill('000001');
  await page.getByRole('button', { name: 'Use this code' }).click();
  await page.getByRole('group', { name: 'Tests' }).getByRole('button', { name: /CEP-04/ }).click();
  const m365 = page.locator('#main fieldset').filter({ hasText: 'Email & office suite (cloud)' });
  await expect(m365.getByText('Normal account')).toBeVisible();
  await expect(m365).not.toContainText('no MFA prompt');
});

test('a Module C step runs in a facilitator playlist from the keyboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'projector-1280', 'projector check');
  await freshStart(page);
  await page.goto('/facilitator/');
  await page.getByRole('button', { name: /^All 16 scenarios/ }).click();
  // Add C1 first: an empty playlist falls back to every scenario.
  await page.getByRole('checkbox', { name: /^C1/ }).check();
  for (let i = 1; i <= 16; i++) await page.getByRole('checkbox', { name: new RegExp(`^A${i} `) }).uncheck();
  await expect(page.getByRole('heading', { name: /Playlist \(1\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start session' }).click();
  await expect(page.getByRole('toolbar', { name: 'Presenter controls' })).toContainText('Step 1 of 1');
  await expect(page.getByRole('heading', { level: 1, name: 'Before the assessor arrives' })).toBeVisible();
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Session summary' })).toBeVisible();
});
