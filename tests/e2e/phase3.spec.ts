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
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = deflateSync(Buffer.concat(rows));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const LOC_PNG = makePng(64, 48, 45, 95, 165);

test.describe('Castline Phase 3 E2E', () => {
  test('browses storage tree/cards, creates location with photo, adds & relocates car, tests QR label & scanner lookup, deletes with unassign', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Phase 3 storage flow runs once on desktop');

    // 1. Open Storage overview & inspect Tree and Card views
    await page.goto('/storage');
    await expect(page.getByRole('heading', { name: 'Storage' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Home/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Display Cabinet 1/i }).first()).toBeVisible();

    await page.getByLabel('Card view').click();
    await expect(page.getByText('Display Cabinet 1').first()).toBeVisible();
    await page.getByLabel('Tree view').click();

    // 2. Create a new location inside Display Cabinet 1
    await page.getByLabel('Add child inside Display Cabinet 1').click();
    await page.getByLabel(/Name/i).fill('E2E Test Drawer');
    await page.getByLabel(/Capacity/i).fill('6');
    await page.getByLabel(/Short Code/i).fill('LOC-E2E3');
    await page.getByRole('button', { name: 'Create location' }).click();
    await expect(page.getByText('E2E Test Drawer', { exact: true })).toBeVisible();

    // 3. Open location detail page, upload a location photo, verify QR label
    await page
      .getByRole('link', { name: /E2E Test Drawer/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/storage\//);
    await expect(page.getByRole('heading', { name: 'E2E Test Drawer' })).toBeVisible();
    await expect(page.getByText('LOC-E2E3')).toBeVisible();

    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'drawer.png',
      mimeType: 'image/png',
      buffer: LOC_PNG,
    });
    await page.getByRole('button', { name: /Upload 1 photo/i }).click();
    await expect(page.getByText('Location photos uploaded')).toBeVisible();

    // Open Location QR Label dialog
    await page.getByRole('button', { name: 'QR label' }).click();
    await expect(page.getByRole('heading', { name: 'Printable QR Label' })).toBeVisible();
    await expect(page.getByAltText('QR code for E2E Test Drawer')).toBeVisible();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .first()
      .click();

    // 4. Add a car directly into this location
    await page.getByRole('button', { name: 'Add car here' }).first().click();
    const qaDialog = page.getByRole('dialog');
    await qaDialog.getByLabel(/Vehicle Model/i).fill('E2E Stored Supra');
    await qaDialog.locator('#qa-brand').click();
    await page.getByPlaceholder('Search…').fill('Mini GT');
    await page.getByRole('button', { name: 'Mini GT', exact: true }).click();
    await qaDialog.getByRole('button', { name: 'Save car' }).click();
    await expect(page).toHaveURL(/\/cars\//);
    await expect(page.getByRole('heading', { name: 'E2E Stored Supra' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'E2E Test Drawer' })).toBeVisible();

    // 5. Open Car QR Label dialog
    await page.getByRole('button', { name: 'QR label' }).click();
    await expect(page.getByRole('heading', { name: 'Printable QR Label' })).toBeVisible();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .first()
      .click();

    // 6. Test QR Scanner manual short-code lookup back to the storage location
    await page.getByRole('link', { name: 'Storage', exact: true }).click();
    await page.getByRole('button', { name: 'Scan / Lookup' }).click();
    await page.getByLabel(/Short code/i).fill('LOC-E2E3');
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page).toHaveURL(/\/storage\//);
    await expect(page.getByRole('heading', { name: 'E2E Test Drawer' })).toBeVisible();

    // 7. Toggle Include sub-locations switch & delete location with unassign confirmation
    await page.getByRole('switch', { name: /Include sub-locations/i }).click();
    await expect(page.getByRole('heading', { name: 'E2E Stored Supra' })).toBeVisible();

    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText(/Unassign cars & delete/i)).toBeVisible();
    await page.getByRole('button', { name: /Unassign cars & delete/i }).click();
    await expect(page).toHaveURL(/\/storage$/);
    await expect(page.getByText('E2E Test Drawer', { exact: true })).toHaveCount(0);

    // Clean up test car
    await page.getByRole('link', { name: 'My Garage' }).click();
    await page.getByLabel('Search collection').fill('E2E Stored Supra');
    await page
      .getByRole('link', { name: /E2E Stored Supra/i })
      .first()
      .click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
