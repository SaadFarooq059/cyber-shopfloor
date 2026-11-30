import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Collects uncaught page errors so a test can assert there were none. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Records any request that leaves the site (SPEC §16: no runtime network requests; runs offline once loaded). */
export function trackExternalRequests(page: Page, baseURL: string): string[] {
  const external: string[] = [];
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(baseURL) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
  });
  return external;
}

/** No horizontal page scroll at the current viewport (CONTRIBUTING.md, accessibility). */
export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page scrolls horizontally').toBeLessThanOrEqual(0);
}

/** WCAG 2.2 A/AA automated checks (axe). Fails on serious or critical violations. */
export async function expectAccessible(page: Page) {
  // Let entrance animations finish: axe measures colours as rendered, and a half-faded element would
  // report false contrast failures that no user ever sees.
  await page.waitForFunction(
    () => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    null,
    { timeout: 5000 },
  );
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')})`)).toEqual([]);
}

/** Opens the site menu on narrow screens if needed, then follows a main-nav link. */
export async function navTo(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
}

/** Clears saved progress before a test. */
export async function freshStart(page: Page, { tour = false }: { tour?: boolean } = {}) {
  await page.goto('/');
  await page.evaluate((keepTour) => {
    try {
      localStorage.clear();
      // The factory's first-visit tour has its own test; elsewhere it would only get in the way.
      if (!keepTour) localStorage.setItem('css-tour-seen', '1');
    } catch {
      /* ignore */
    }
  }, tour);
}

/** Picks a company model on the home page the way a person would: by clicking its card. */
export async function chooseCompany(page: Page, name: RegExp) {
  await page.getByTestId('company').filter({ hasText: name }).click();
  await expect(page.getByRole('radio', { name })).toBeChecked();
}
