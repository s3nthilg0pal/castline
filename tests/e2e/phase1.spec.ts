import { deflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(tag: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tagBuf = Buffer.from(tag, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tagBuf, data])), 0);
  return Buffer.concat([len, tagBuf, data, crc]);
}

function makePng(w: number, h: number, r: number, g: number, b: number): Buffer {
  const rows: Buffer[] = [];
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3);
    row[0] = 0;
    for (let x = 0; x < w; x++) {
      row[1 + x * 3] = r;
      row[2 + x * 3] = g;
      row[3 + x * 3] = b;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const idat = deflateSync(Buffer.concat(rows));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Valid 64x48 RGB PNG generated at runtime for real upload + Lanczos thumbnail tests
const TINY_PNG = makePng(64, 48, 200, 42, 42);

test.describe('Castline Phase 1 E2E', () => {
  test('browses, searches, filters, adds with photo, detects duplicates, edits, favourites, archives, and deletes', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Full CRUD flow runs once on desktop');

    // 1. Open My Garage & verify live seeded counts (14 active, 1 archived)
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'My Garage' })).toBeVisible();
    await expect(page.getByText('Skyline GT-R')).toBeVisible();
    await expect(page.getByText('911 GT3 RS')).toBeVisible();
    await expect(page.getByText('14', { exact: true }).first()).toBeVisible();

    // 2. Search by casting number
    const searchBox = page.getByLabel('Search collection');
    await searchBox.fill('GRJ92');
    await expect(page.getByText('Skyline GT-R')).toBeVisible();
    await expect(page.getByText('911 GT3 RS')).toHaveCount(0);
    await page.getByLabel('Clear search').click();
    await expect(page.getByText('911 GT3 RS')).toBeVisible();

    // 3. Density toggle
    await page.getByLabel('Compact density').click();
    await page.getByLabel('Comfortable density').click();

    // 4. Filter by archived via summary strip -> verify Corvette C8.R appears -> clear
    await page.getByRole('button', { name: /archived/i }).click();
    await expect(page.getByText('Corvette C8.R')).toBeVisible();
    await expect(page.getByText('Archived only')).toBeVisible();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('911 GT3 RS')).toBeVisible();

    // 5. Quick-Add car with photo
    await page.getByRole('button', { name: 'Add Car' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Quick Add Car')).toBeVisible();
    await dialog.getByLabel(/Vehicle Model/i).fill('E2E Test Countach');

    // Select Mini GT brand via combobox
    await dialog.locator('#qa-brand').click();
    await page.getByPlaceholder('Search…').fill('Mini GT');
    await page.getByRole('button', { name: 'Mini GT', exact: true }).click();

    // Upload PNG photo
    const fileInput = dialog.locator('input[type="file"][multiple]');
    await fileInput.setInputFiles({
      name: 'countach.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    await expect(dialog.getByText('countach.png', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Save car' }).click();

    // Navigates to Car Detail Page with uploaded photo
    await expect(page.getByRole('heading', { name: 'E2E Test Countach' })).toBeVisible();
    await expect(page.getByLabel('Open full-screen photo')).toBeVisible();
    const carUrl = page.url();

    // 6. Duplicate warning in Quick-Add
    await page.getByRole('button', { name: 'Add Car' }).first().click();
    const dupDialog = page.getByRole('dialog');
    await dupDialog.getByLabel(/Vehicle Model/i).fill('E2E Test Countach');
    await dupDialog.locator('#qa-brand').click();
    await page.getByPlaceholder('Search…').fill('Mini GT');
    await page.getByRole('button', { name: 'Mini GT', exact: true }).click();
    await expect(dupDialog.getByText(/Possible duplicate found/i)).toBeVisible();
    await dupDialog.getByLabel('Close').click();

    // 7. Edit car (add colour & notes)
    await page.getByRole('link', { name: 'Edit' }).click();
    await page.locator('#f-colour').fill('Rosso Corsa');
    await page.locator('#f-notes').fill('Added during E2E test.');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Rosso Corsa')).toBeVisible();
    await expect(page.getByText('Added during E2E test.')).toBeVisible();

    // 8. Favourite toggle (optimistic) -> check /favourites
    await page.getByRole('button', { name: 'Favourite', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Favourited' })).toBeVisible();
    await page.getByRole('link', { name: 'Favourites' }).click();
    await expect(page.getByRole('heading', { name: 'E2E Test Countach' })).toBeVisible();

    // 9. Return to car detail, duplicate, archive duplicate, and delete both
    await page.goto(carUrl);
    await page.getByRole('button', { name: 'Duplicate' }).click();
    await page.waitForURL((u) => u.href !== carUrl);
    await expect(page.getByRole('heading', { level: 1, name: 'E2E Test Countach' })).toBeVisible();

    // Archive duplicate
    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('button', { name: 'Restore' })).toBeVisible();

    // Permanently delete duplicate
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page.getByRole('heading', { name: 'My Garage' })).toBeVisible();

    // Permanently delete original
    await page.goto(carUrl);
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page.getByRole('heading', { name: 'My Garage' })).toBeVisible();
    await expect(page.getByText('E2E Test Countach')).toHaveCount(0);
  });

  test('mobile viewport renders garage cleanly without horizontal overflow and opens nav menu', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Mobile layout check');

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'My Garage' })).toBeVisible();
    await expect(page.getByText('Skyline GT-R')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.getByLabel('Open menu').click();
    await expect(page.getByRole('link', { name: 'Favourites' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible();
  });
});
