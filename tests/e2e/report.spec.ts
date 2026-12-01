import fs from 'node:fs';
import * as XLSX from 'xlsx';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoHorizontalScroll, trackErrors, trackExternalRequests } from './helpers';

// Readiness report (SPEC §19.2), using a dummy own company imported from a fixture file.
async function importDummy(page: Page) {
  await page.goto('/my-company/');
  await page.getByLabel('Choose the exported file').setInputFiles('tests/fixtures/own-company.json');
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByTestId('own-record')).toContainText('Dummy Widgets Test Co');
}

function trackConsoleErrors(page: Page): string[] {
  const out: string[] = [];
  page.on('console', (m) => m.type() === 'error' && out.push(m.text()));
  return out;
}

test('report: every section, editable plan, prints on A4, exports .xlsx and JSON', async ({ page, baseURL }, info) => {
  const errors = trackErrors(page);
  const consoleErrors = trackConsoleErrors(page);
  const external = trackExternalRequests(page, baseURL as string);
  await importDummy(page);
  await page.goto('/report/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Readiness report: Dummy Widgets Test Co');
  await expect(page.getByText('Stored on this device only.').first()).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Disclaimer' })).toContainText('your company, stored on this device only');
  for (const h of ['Company summary', 'Scope', 'Findings by control', 'Danzell readiness by section', 'Cyber Essentials Plus risks', 'Awareness results', 'Action plan']) {
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
  }
  const rows = page.getByTestId('plan-row');
  await expect(rows.first()).toContainText('Fix: MFA not on for every account');
  await expect(rows.first()).toContainText('Automatic-fail topic');
  await expect(page.getByRole('row', { name: /CEP-04/ })).toContainText('Would fail');

  // Edit the plan; it is kept on this device.
  await page.getByRole('textbox', { name: 'Owner for priority 1', exact: true }).fill('IT lead');
  await page.getByRole('checkbox', { name: 'Done (priority 1)', exact: true }).check();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Owner for priority 1', exact: true })).toHaveValue('IT lead');
  await expect(page.getByRole('checkbox', { name: 'Done (priority 1)', exact: true })).toBeChecked();
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  // Print: A4, with the typed owner (not an input box) and the disclaimer.
  if (info.project.name === 'projector-1280') {
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('group', { name: 'Print and export' })).toBeHidden();
    await expect(page.locator('.print-only', { hasText: 'IT lead' })).toBeVisible();
    const pdf = await page.pdf({ format: 'A4' });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(pages).toBeGreaterThan(1);
    expect(pages).toBeLessThanOrEqual(6);
    await page.emulateMedia({ media: 'screen' });
  }

  // Exports.
  const [x] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download spreadsheet (.xlsx)' }).click()]);
  expect(x.suggestedFilename()).toMatch(/^readiness-report-dummy-widgets-test-co-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const xp = info.outputPath('report.xlsx');
  await x.saveAs(xp);
  const wb = XLSX.read(fs.readFileSync(xp));
  expect(wb.SheetNames).toEqual(['About', 'Company', 'Scope', 'Findings', 'Danzell readiness', 'Danzell readiness sheet', 'CE Plus risks', 'CE Plus results', 'Awareness', 'Action plan']);
  const about = XLSX.utils.sheet_to_json<string[]>(wb.Sheets.About!, { header: 1 });
  expect(about.map((r) => r[0])).toEqual(['Readiness report', 'Generated', 'Storage', 'Not certification', 'Disclaimer']);
  const plan = XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets['Action plan']!);
  expect(plan[0]).toMatchObject({ Action: 'Fix: MFA not on for every account', Owner: 'IT lead', Done: 'Yes' });

  const [j] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download JSON' }).click()]);
  const jp = info.outputPath('report.json');
  await j.saveAs(jp);
  const json = JSON.parse(fs.readFileSync(jp, 'utf8'));
  expect(json.kind).toBe('cyber-shopfloor-readiness-report');
  expect(json.storage).toContain('Stored on this device only');
  expect(json.disclaimer).toContain('readiness notes only');
  expect(json.report.plan[0].owner).toBe('IT lead');

  expect(errors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(external, 'requests to other sites').toEqual([]);
});

test('report for a bundled model says it is fictional and offers building your own', async ({ page }) => {
  await page.goto('/report/');
  await expect(page.getByText('Fictional company model.').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Build your own company' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Disclaimer' })).toContainText('fictional company');
});
