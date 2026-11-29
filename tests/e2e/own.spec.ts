import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoHorizontalScroll, trackErrors, trackExternalRequests } from './helpers';

// "Your own company" (SPEC §19). Dummy data only. Every test also checks nothing is sent to another site.

async function quickCompany(page: Page, name = 'Dummy Works') {
  await page.goto('/my-company/');
  await page.getByRole('button', { name: 'Start the step-by-step form' }).click();
  await page.getByLabel('Company name').first().fill(name);
  await page.getByRole('button', { name: /Next: Areas/ }).click();
  await page.getByRole('button', { name: '+ Office' }).click();
  await page.getByRole('button', { name: '+ Online services' }).click();
  await page.getByRole('button', { name: /Next: People/ }).click();
  await page.getByRole('button', { name: '+ Add a person' }).click();
  await page.getByLabel('Job title').fill('Owner');
  await page.getByLabel('Board level').check();
  await page.getByRole('button', { name: /Next: Suppliers/ }).click();
  await page.getByRole('button', { name: /Next: Devices/ }).click();
  await page.getByRole('button', { name: '+ Add a device or service' }).click();
  await page.getByLabel('Name').first().fill('Office PCs');
  await page.getByLabel('How many').fill('3');
  await page.getByRole('button', { name: '+ Add a device or service' }).click();
  await page.getByLabel('Name').nth(1).fill('Email and files');
  await page.getByLabel('Type').nth(1).selectOption('Cloud');
  await page.getByLabel('Area').nth(1).selectOption({ label: 'Online services' });
  await page.getByRole('button', { name: /Next: Data/ }).click();
  await page.getByRole('button', { name: /Next: Check/ }).click();
  await expect(page.getByTestId('own-preview')).toContainText(name);
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'is saved on this device' })).toBeVisible();
}

test('guided form: build, save, answer readiness questions; the gaps reach Module B and the picker', async ({ page, baseURL }) => {
  const errors = trackErrors(page);
  const external = trackExternalRequests(page, baseURL as string);
  await page.goto('/my-company/');
  await page.getByRole('button', { name: 'Start the step-by-step form' }).click();
  // Next without a name: a friendly error, focus moves to it.
  await page.getByRole('button', { name: /Next: Areas/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Please fix this' })).toContainText('Give your company a name');
  await expectAccessible(page);

  await quickCompany(page);
  await page.getByRole('link', { name: 'Next: answer the readiness questions' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dummy Works');
  await page.getByRole('group', { name: /Office PCs: Are security updates/ }).getByRole('radio', { name: 'No', exact: true }).check();
  await page.getByRole('group', { name: /Email and files: Is multi-factor/ }).getByRole('radio', { name: 'Not sure' }).check();
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);
  await page.getByRole('button', { name: 'Save answers' }).click();
  await expect(page.locator('#readiness-status')).toContainText('2 gaps and checks');

  await page.goto('/essentials/controls/');
  await expect(page.getByText('Security updates not always installed within 14 days').first()).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('company').filter({ hasText: 'Dummy Works' })).toContainText('Your company (stored on this device)');
  expect(errors).toEqual([]);
  expect(external, 'requests to other sites').toEqual([]);
});

test('spreadsheet: a filled-in template previews and saves; a broken one lists row-by-row errors', async ({ page, baseURL }) => {
  const external = trackExternalRequests(page, baseURL as string);
  await page.goto('/my-company/');
  // The template is a static file on this site.
  const res = await page.request.get('/templates/your-company-template.xlsx');
  expect(res.status()).toBe(200);

  await page.getByLabel('Upload your filled-in spreadsheet').setInputFiles('tests/fixtures/own-valid.xlsx');
  await expect(page.getByRole('alert').filter({ hasText: 'needs a few fixes' })).toContainText('Type your company name first');
  await page.getByLabel('Company name').fill('Dummy Fab');
  await page.getByLabel('Upload your filled-in spreadsheet').setInputFiles('tests/fixtures/own-broken.xlsx');
  const alert = page.getByRole('alert').filter({ hasText: 'needs a few fixes' });
  await expect(alert).toContainText("Row 3 on Assets: zone 'Warehouse' doesn't exist.");
  await expect(alert).toContainText("Row 2 on People: role 'Boss' isn't one of the options.");
  await expectAccessible(page);

  await page.getByLabel('Upload your filled-in spreadsheet').setInputFiles('tests/fixtures/own-valid.xlsx');
  const preview = page.getByTestId('own-preview');
  await expect(preview).toContainText('Dummy Fab');
  await expect(preview.getByRole('definition').nth(1)).toHaveText('4'); // devices and services
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByTestId('own-record')).toContainText('Dummy Fab');
  // Saved on the device: still there after a reload.
  await page.reload();
  await expect(page.getByTestId('own-record')).toContainText('Dummy Fab');
  expect(external, 'requests to other sites').toEqual([]);
});

test('export, import and "Delete all my data"', async ({ page, baseURL }, info) => {
  const external = trackExternalRequests(page, baseURL as string);
  await quickCompany(page, 'Dummy Export');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export', exact: true }).click()]);
  const file = info.outputPath('export.json');
  await dl.saveAs(file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(json.kind).toBe('cyber-shopfloor-own-company');
  expect(json.draft.name).toBe('Dummy Export');

  // Delete it, then bring it back from the file.
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete Dummy Export' }).click();
  await expect(page.getByTestId('own-record')).toHaveCount(0);
  await page.getByLabel('Choose the exported file').setInputFiles(file);
  await expect(page.getByTestId('own-preview')).toContainText('Dummy Export');
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByTestId('own-record')).toHaveCount(1);
  await page.getByLabel('Choose the exported file').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"kind":"x"}') });
  await expect(page.getByRole('alert').filter({ hasText: "can't be imported" })).toContainText("isn't a company file exported from the simulator");

  // Delete all my data: own companies, their progress, and the selection go.
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Yes, delete everything' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'all your company data has been deleted' })).toBeVisible();
  await expect(page.getByTestId('own-record')).toHaveCount(0);
  const left = await page.evaluate(async () => {
    const progress = localStorage.getItem('css-progress-v1') ?? '';
    const rows = await new Promise<number>((resolve) => {
      const req = indexedDB.open('cyber-shopfloor');
      req.onsuccess = () => {
        const tx = req.result.transaction('own-companies', 'readonly');
        const c = tx.objectStore('own-companies').count();
        c.onsuccess = () => resolve(c.result);
      };
    });
    return { mine: progress.includes('my-'), rows };
  });
  expect(left).toEqual({ mine: false, rows: 0 });
  await page.reload();
  await expect(page.getByTestId('own-record')).toHaveCount(0);
  expect(external, 'requests to other sites').toEqual([]);
});
