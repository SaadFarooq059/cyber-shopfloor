import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoHorizontalScroll, freshStart, trackErrors, trackExternalRequests } from './helpers';

const start = async (page: Page, id: string) => {
  await page.goto(`/games/${id}/`);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('game')).toHaveAttribute('data-phase', 'playing');
};

test('the games page lists six games; Inbox sort plays by keyboard and feeds the debrief and action sheet', async ({ page, baseURL }) => {
  const errors = trackErrors(page);
  const external = trackExternalRequests(page, baseURL!);
  await freshStart(page);
  await page.goto('/awareness/');
  await page.getByTestId('games-cta').getByRole('link', { name: 'Play the games' }).click();
  const list = page.getByTestId('games-list');
  await expect(list.getByRole('listitem')).toHaveCount(6);
  await expectAccessible(page);
  await list.getByRole('link', { name: 'Play Inbox sort' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  const card = page.getByTestId('game-card');
  await expect(card).toContainText('1 of 10');
  await expect(card).toContainText('.example');
  // Bank details change: report. Feedback and red flags appear straight away in solo play.
  await page.keyboard.press('3');
  await expect(page.getByTestId('game-feedback')).toHaveAttribute('data-verdict', 'right');
  await expect(page.getByTestId('game-flags')).toContainText('Secret');
  await expect(card.locator('mark.flag-hit').first()).toBeVisible();
  await expectAccessible(page);
  // Answer the rest "Safe" (some right, some wrong), then results.
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('ArrowRight');
    await expect(card).toContainText(`${i + 2} of 10`);
    await page.keyboard.press('1');
  }
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('game')).toHaveAttribute('data-phase', 'done');
  const score = await page.getByTestId('game-score').innerText();
  expect(score).toMatch(/^\d+ \/ 10$/);
  await expect(page.getByTestId('game-missed').getByRole('listitem').first()).toContainText('Right answer');
  await expectAccessible(page);

  await page.getByTestId('game').getByRole('link', { name: 'Debrief' }).click();
  const debrief = page.getByTestId('games-debrief');
  await expect(debrief.getByRole('row', { name: /G2 Inbox sort/ })).toContainText(score);
  await expect(debrief).toContainText('Recognise suspicious messages');
  await page.goto('/action-sheet/');
  await expect(page.getByText(/Games played: Inbox sort \(\d+\/10\)/)).toBeVisible();
  await page.goto('/games/');
  await expect(page.getByTestId('games-list').getByRole('listitem').filter({ hasText: 'Inbox sort' }).getByTestId('game-last-score')).toHaveText(`Last score: ${score}`);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('Spot the hazards: inspect from the list by keyboard, mark problems, see false alarms and what was missed', async ({ page }) => {
  await freshStart(page);
  await page.goto('/games/G1/');
  await page.getByRole('button', { name: 'Office' }).first().click();
  await page.getByRole('button', { name: 'Start' }).click();
  const listEl = page.getByTestId('spot-list');
  await expect(listEl.getByRole('button')).toHaveCount(12);
  await expect(page.getByTestId('spot-game')).toContainText('9 security problems to find');
  // The monitor with a sticky note: a problem.
  const monitor = listEl.getByRole('button', { name: /Monitor by the window/ });
  await monitor.focus();
  await page.keyboard.press('Enter');
  const inspect = page.getByTestId('spot-inspect');
  await expect(inspect.getByRole('heading', { name: 'Monitor by the window' })).toBeFocused();
  await expect(inspect).toContainText('sticky note');
  await page.keyboard.press('1');
  await expect(inspect.getByTestId('game-feedback')).toHaveAttribute('data-verdict', 'right');
  await expect(page.getByTestId('game-progress')).toHaveText('Problems found: 1 of 9');
  // A locked screen is fine: calling it a problem is a false alarm.
  await listEl.getByRole('button', { name: /Desk by the printer/ }).click();
  await page.keyboard.press('1');
  await expect(inspect.getByTestId('game-feedback')).toHaveAttribute('data-verdict', 'wrong');
  // Scan from the top: the sticky header over a scrolled list reads as overlapping targets.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Finish the walk' }).click();
  await expect(page.getByTestId('game-score')).toHaveText('1 / 9');
  const missed = page.getByTestId('game-missed');
  await expect(missed.getByRole('listitem')).toHaveCount(9); // 8 hazards missed + 1 false alarm
  await expect(missed).toContainText('Desk by the printer');
});

test('trainer mode: big type, the room answer is hidden until R, and teams take turns', async ({ page }) => {
  await freshStart(page);
  await page.goto('/games/G3/');
  await page.getByRole('checkbox', { name: /Trainer mode/ }).check();
  await page.getByRole('checkbox', { name: /Team A and Team B/ }).check();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('game')).toHaveClass(/presenter/);
  const teams = page.getByTestId('game-teams');
  await expect(teams).toContainText('Turn: Team A');
  await expect(page.getByTestId('game-card')).toContainText('1 of 10');
  // First card: your own domain is genuine (1). Hidden until R.
  await page.keyboard.press('1');
  await expect(page.getByTestId('game-feedback')).toHaveCount(0);
  await page.keyboard.press('r');
  await expect(page.getByTestId('game-feedback')).toHaveAttribute('data-verdict', 'right');
  await expect(teams).toContainText('Team A: 1');
  await expect(teams).toContainText('Turn: Team B');
  await page.keyboard.press('ArrowRight');
  // Second: a lookalike (2); Team B answers wrongly.
  await page.keyboard.press('1');
  await page.keyboard.press('r');
  await expect(teams).toContainText('Team B: 0');
  await expect(teams).toContainText('Turn: Team A');
  // Full screen still works.
  await page.keyboard.press('f');
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Exit full screen' }).click();
});

test('Patch rush: a schedule within the windows that meets the 14-day rule scores full marks', async ({ page }) => {
  await freshStart(page);
  await start(page, 'G4');
  const plan: Record<string, string> = {
    'Operating system security update': 'Tonight',
    'Laptop operating system security update': 'Tonight',
    'Router firmware fix': 'Saturday',
    'Web browser security update': 'Saturday',
    'Office software security update': 'Saturday',
    'PDF reader update': 'Monthly',
    'Design software feature update': 'Monthly',
    'Label printer firmware': 'Monthly',
  };
  for (const [title, win] of Object.entries(plan)) {
    const sel = page.getByLabel(`Window for ${title}`, { exact: true });
    const value = await sel.locator('option', { hasText: win }).first().getAttribute('value');
    await sel.selectOption(value!);
  }
  // Tonight is full now.
  await expect(page.getByLabel('Window for PDF reader update', { exact: true }).locator('option', { hasText: 'Tonight' })).toBeDisabled();
  await page.getByRole('button', { name: 'Check the schedule' }).click();
  await expect(page.locator('[data-testid="patch-row"][data-result="right"]')).toHaveCount(8);
  await page.getByRole('button', { name: /See results/ }).click();
  await expect(page.getByTestId('game-score')).toHaveText('8 / 8');
});

test('Three random words: the builder gives NCSC tips and nothing typed is stored', async ({ page }) => {
  await freshStart(page);
  await start(page, 'G6');
  await expect(page.getByTestId('game-card')).toContainText('1 of 8');
  for (let i = 0; i < 8; i++) {
    await expect(page.getByTestId('game-card')).toContainText(`${i + 1} of 8`);
    await page.keyboard.press('2');
    await expect(page.getByTestId('game-feedback')).toBeVisible();
    await page.keyboard.press('ArrowRight');
  }
  const builder = page.getByTestId('game-builder');
  await expect(builder.getByRole('heading', { name: 'Build your own passphrase' })).toBeFocused();
  await builder.getByLabel('Word 1').fill('password');
  await builder.getByLabel('Word 2').fill('lantern');
  await expect(page.getByTestId('builder-feedback')).toContainText('Avoid obvious words: password');
  await builder.getByLabel('Word 1').fill('marmalade');
  await builder.getByLabel('Word 3').fill('glacier');
  await expect(page.getByTestId('builder-feedback')).toContainText('Strong');
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain('marmalade');
  expect(stored).not.toContain('glacier');
  await builder.getByRole('button', { name: 'See results' }).click();
  await expect(page.getByTestId('game-score')).toHaveText(/\/ 8$/);
});

test('optional timer: when it runs out the game ends with what was answered', async ({ page }) => {
  await page.clock.install();
  await freshStart(page);
  await page.goto('/games/G5/');
  await page.getByLabel('Timer').selectOption('60');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('game-timer')).toHaveText('1:00');
  await expect(page.getByTestId('game-card')).toBeVisible();
  await page.keyboard.press('1');
  await page.clock.runFor(61_000);
  await expect(page.getByTestId('game')).toHaveAttribute('data-phase', 'done');
  await expect(page.getByTestId('game-score')).toHaveText(/\/ 10$/);
});

test('facilitator: a game in the playlist runs in trainer mode and moves on with →', async ({ page }) => {
  await freshStart(page);
  await page.goto('/facilitator/');
  await page.getByRole('button', { name: /^Core session/ }).click();
  await page.getByTestId('playlist-games').getByRole('checkbox', { name: /G3 Link check/ }).check();
  await expect(page.locator('section[aria-labelledby="order"]')).toContainText('Game: Link check');
  // Just the game: untick the incidents.
  for (const id of ['A1', 'A2', 'A4', 'A6', 'A10', 'A15']) await page.getByRole('checkbox', { name: new RegExp(`^${id} `) }).uncheck();
  await page.getByRole('button', { name: 'Start session' }).click();
  await expect(page.getByText(/Game 1 of 1/)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Trainer mode/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Finish now' }).click();
  await expect(page.getByRole('button', { name: /Finish session \(→\)/ })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Session summary' })).toBeVisible();
  await expect(page.getByText('Awareness game: the full results are in the debrief.')).toBeVisible();
});

test('games work at phone width without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await freshStart(page);
  for (const id of ['G1', 'G2', 'G4']) {
    await start(page, id);
    await expectNoHorizontalScroll(page);
  }
  // The page clips sideways overflow, so also check Patch rush's dropdowns fit on screen.
  const box = await page.getByLabel('Window for Router firmware fix', { exact: true }).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
});
