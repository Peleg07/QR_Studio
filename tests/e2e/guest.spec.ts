import { expect, test } from '@playwright/test';
import QRCode from 'qrcode';

test('guest creates and downloads a scannable website QR', async ({ page }) => {
  await page.goto('/studio', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Website URL').fill('https://example.com/menu');
  await expect(page.getByRole('status').filter({ hasText: 'Ready to scan' })).toBeVisible();
  const preview = page.getByAltText('Generated QR code');
  await expect(preview).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('qr-studio.png');
});

test('scanner decodes an uploaded image without navigating', async ({ page }) => {
  await page.goto('/scanner', { waitUntil: 'domcontentloaded' });
  const png = await QRCode.toBuffer('https://example.com/menu', { type: 'png', width: 512, margin: 4 });
  await page.locator('input[type="file"]').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('https://example.com/menu', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/scanner$/);
});

test('dense Hebrew maps payload validates in the editor', async ({ page }) => {
  await page.goto('/en/studio', { waitUntil: 'domcontentloaded' });
  await page.locator('#type').selectOption('location');
  await page.locator('#content').fill('תל אביב');
  await expect(page.getByRole('button', { name: 'PNG', exact: true })).toBeEnabled({ timeout: 20_000 });
});

test('Hebrew interface sets RTL and keeps URL input usable', async ({ page }) => {
  await page.goto('/he/studio', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.locator('#content').fill('https://example.com/שלום');
  await expect(page.getByRole('button', { name: 'PNG', exact: true })).toBeEnabled({ timeout: 20_000 });
});

test('theme preference persists after reload', async ({ page }) => {
  await page.goto('/en/studio', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Theme').selectOption('dark');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('guest design can be saved and favorited locally', async ({ page }) => {
  await page.goto('/en/studio', { waitUntil: 'domcontentloaded' });
  await page.locator('#content').fill('https://example.com/saved');
  await page.getByRole('button', { name: 'Save current QR' }).click();
  await expect(page.getByText('website: https://example.com/saved')).toBeVisible();
  await page.getByRole('button', { name: 'Add favorite' }).click();
  await expect(page.getByRole('button', { name: 'Remove favorite' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('website: https://example.com/saved')).toBeVisible();
});
