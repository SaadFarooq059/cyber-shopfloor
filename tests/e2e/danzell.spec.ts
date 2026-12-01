import fs from 'node:fs';
import * as XLSX from 'xlsx';
import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalScroll, trackErrors, trackExternalRequests } from './helpers';

// Danzell readiness (SPEC §19.3) with a DUMMY question file (tests/fixtures/danzell-sample.xlsx): never IASME text.
test('Danzell: upload, automatic-fail first, notes kept (text never stored), workbook with and without text', async ({ page, baseURL }, info) => {
  const errors = trackErrors(page);
  const external = trackExternalRequests(page, baseURL as string);
  await page.goto('/my-company/');
  await page.getByLabel('Choose the exported file').setInputFiles('tests/fixtures/own-company.json');
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByTestId('own-record')).toHaveCount(1);

  await page.goto('/danzell/');
  // No file yet: sections only, with section numbers and links to the official documents.
  await expect(page.getByTestId('dz-section')).toHaveCount(8);
  await expect(page.getByTestId('dz-section').filter({ hasText: 'Firewalls' })).toContainText('A4 ·');
  await expect(page.getByRole('link', { name: /IASME: preview and download the Danzell questions/ })).toHaveAttribute('href', /iasme\.co\.uk/);

  await page.getByLabel('Upload the official Danzell Excel file (.xlsx)').setInputFiles('tests/fixtures/danzell-sample.xlsx');
  await expect(page.getByText('Read 13 questions from danzell-sample.xlsx.')).toBeVisible();
  await expect(page.getByTestId('dz-question')).toHaveCount(13);
  const first = page.getByRole('region', { name: 'Automatic-fail questions first' }).getByTestId('dz-question');
  await expect(first).toHaveCount(3);
  await expect(first.filter({ hasText: 'A7.16' })).toContainText('Gap');
  await expect(first.filter({ hasText: 'A6.4' })).toContainText('Operating system and router/firewall firmware updates within 14 days');
  await expect(first.filter({ hasText: 'A6.5' })).toContainText('Application updates within 14 days');
  // Insurance is information only: not assessed, nothing to rate.
  const insurance = page.getByTestId('dz-question').filter({ hasText: 'A3.1' });
  await expect(insurance).toContainText('Not assessed');
  await expect(page.getByLabel('Your status for question A3.1')).toHaveCount(0);
  await page.getByLabel('Your notes for question A7.16').fill('Ask the IT supplier for an MFA screenshot');
  await page.getByLabel('Your status for question A1.1').selectOption('ready');
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  const workbook = async (name: string) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the workbook (.xlsx)' }).click()]);
    const f = info.outputPath(name);
    await d.saveAs(f);
    return XLSX.read(fs.readFileSync(f));
  };
  const plain = await workbook('plain.xlsx');
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(plain.Sheets.Questions!);
  expect(Object.keys(rows[0]!)).not.toContain('Question text (from your file)');
  expect(rows.find((r) => r['Question number'] === 'A7.16')).toMatchObject({ 'Your status': 'Gap', 'Your notes': 'Ask the IT supplier for an MFA screenshot', 'Automatic-fail topic': 'MFA on every cloud service account' });
  expect(rows.find((r) => r['Question number'] === 'A1.1')?.['Your status']).toBe('Ready');
  expect(JSON.stringify(rows)).not.toContain('dummy test question');

  await page.getByLabel('Include question text in my export').check();
  const withText = XLSX.utils.sheet_to_json<Record<string, string>>((await workbook('text.xlsx')).Sheets.Questions!);
  expect(withText.find((r) => r['Question number'] === 'A6.4')?.['Question text (from your file)']).toContain('dummy test question');

  // On the device: numbers and notes, never the question text.
  const stored = await page.evaluate(() => localStorage.getItem('css-progress-v1') ?? '');
  expect(stored).toContain('Ask the IT supplier');
  expect(stored).not.toContain('dummy test question');
  await page.reload();
  await expect(page.getByTestId('dz-question')).toHaveCount(13);
  await expect(page.getByText("The question text isn't kept on this device")).toBeVisible();
  await expect(page.getByLabel('Your notes for question A7.16')).toHaveValue('Ask the IT supplier for an MFA screenshot');

  // A file in a layout we don't recognise: sections only.
  await page.getByLabel('Upload the official Danzell Excel file (.xlsx)').setInputFiles('tests/fixtures/danzell-unrecognised.xlsx');
  await expect(page.getByText("The file's layout wasn't recognised")).toBeVisible();
  await expect(page.getByTestId('dz-section')).toHaveCount(8);
  expect(errors).toEqual([]);
  expect(external, 'requests to other sites').toEqual([]);
});

test('Danzell readiness sheet works without uploading anything: checks by section, flags first, owner and date, exports', async ({ page, baseURL }, info) => {
  const errors = trackErrors(page);
  const external = trackExternalRequests(page, baseURL as string);
  await page.goto('/essentials/');
  await page.getByRole('link', { name: /Danzell readiness sheet/ }).first().click();
  await expect(page).toHaveURL(/\/danzell\/$/);

  const flags = page.getByRole('region', { name: 'Check these first' });
  await expect(flags.getByText('Automatic fail')).toHaveCount(2);
  await expect(flags.getByText('Must meet')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 3, name: /^A6 – Security update management/ })).toBeVisible();
  await expect(page.getByTestId('dz-check')).toHaveCount(29);
  const os = page.locator('#chk-su-os-14');
  await expect(os).toContainText('Automatic fail');
  await expect(os).toContainText('Gap');
  await expect(page.locator('#chk-su-supported')).toContainText('Must meet');
  await expect(page.locator('#chk-ins-info')).toContainText('Not assessed');

  await os.getByLabel(/^Owner/).fill('IT supplier');
  await os.getByLabel(/^Target date/).fill('2027-01-10');
  await os.getByLabel(/^Your status/).selectOption('ready');
  await os.getByLabel(/^Your notes/).fill('Patch report requested');
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeVisible();
  // Scan from the top: the sticky header would otherwise sit over whatever was just filled in.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the workbook (.xlsx)' }).click()]);
  const f = info.outputPath('sheet.xlsx');
  await d.saveAs(f);
  const wb = XLSX.read(fs.readFileSync(f));
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets['Readiness sheet']!);
  expect(rows).toHaveLength(29);
  expect(rows.find((r) => String(r.Check).startsWith('High-risk or critical updates for operating systems'))).toMatchObject({
    Section: 'A6 – Security update management',
    'Your status': 'Ready',
    Owner: 'IT supplier',
    'Target date': '2027-01-10',
    'Your notes': 'Patch report requested',
  });
  const about = XLSX.utils.sheet_to_json<string[]>(wb.Sheets.About!, { header: 1 });
  expect(JSON.stringify(about)).toContain('iasme.co.uk');

  await page.reload();
  await expect(page.locator('#chk-su-os-14').getByLabel(/^Owner/)).toHaveValue('IT supplier');
  // The readiness report includes the sheet.
  await page.goto('/report/');
  await expect(page.getByTestId('report-danzell-sheet')).toContainText('29 checks');
  expect(errors).toEqual([]);
  expect(external, 'requests to other sites').toEqual([]);
});
