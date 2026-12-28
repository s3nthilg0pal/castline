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

const AI_CAR_PNG = makePng(64, 48, 220, 40, 40);

test.describe('Castline AI Photo Identification E2E', () => {
  test('prefills Quick Add and Full Form from uploaded photo when AI server is enabled', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'AI identify flow runs once on desktop');
    test.skip(process.env.E2E_AI_ENABLED !== 'true', 'Requires mock AI server enabled');

    // 1. Quick Add: upload photo -> Identify with AI -> verify prefilled fields -> save
    await page.goto('/');
    await page.getByRole('button', { name: 'Add Car' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('input[type="file"][multiple]').setInputFiles({
      name: 'porsche-card.png',
      mimeType: 'image/png',
      buffer: AI_CAR_PNG,
    });
    await dialog.getByRole('button', { name: /Identify with AI/i }).click();

    await expect(dialog.getByText('Prefilled from photo')).toBeVisible();
    await expect(dialog.getByText('high confidence')).toBeVisible();
    await expect(dialog.getByLabel(/Vehicle Model/i)).toHaveValue('911 GT3 RS AI');
    await expect(dialog.locator('#qa-colour')).toHaveValue('Guards Red');

    await dialog.getByRole('button', { name: 'Save car' }).click();
    await expect(page).toHaveURL(/\/cars\//);
    await expect(page.getByRole('heading', { name: 'Porsche 911 GT3 RS AI' })).toBeVisible();
    await expect(page.getByLabel('Open full-screen photo')).toBeVisible();

    // Clean up Quick Add test car
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page).toHaveURL(/\/$/);

    // 2. Full Form (/cars/new): upload photo -> Identify with AI -> verify prefilled fields
    await page.goto('/cars/new');
    await page.locator('input[type="file"][multiple]').setInputFiles({
      name: 'porsche-full.png',
      mimeType: 'image/png',
      buffer: AI_CAR_PNG,
    });
    await page.getByRole('button', { name: /Identify with AI/i }).click();
    await expect(page.getByText('Prefilled from photo')).toBeVisible();
    await expect(page.locator('#f-model')).toHaveValue('911 GT3 RS AI');
    await expect(page.locator('#f-colour')).toHaveValue('Guards Red');
    await expect(page.locator('#f-gen')).toHaveValue('992');
    await expect(page.locator('#f-vyear')).toHaveValue('2023');
    await expect(page.locator('#f-pkg')).toHaveValue('Box');
  });
});
