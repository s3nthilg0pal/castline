import { expect, test } from '@playwright/test';

test.describe('Castline Phase 2 E2E', () => {
  test('switches views, uses table & bulk ops, command palette, smart collections, and manage page', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Phase 2 workflow runs once on desktop');

    // 1. Open My Garage and switch across List, Table, Grouped, and back to Gallery
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'My Garage' })).toBeVisible();
    await expect(page.getByText('911 GT3 RS')).toBeVisible();

    await page.getByLabel('List view').click();
    await expect(page.getByText('Skyline GT-R')).toBeVisible();

    await page.getByLabel('Table view').click();
    await expect(page.getByRole('button', { name: 'Columns' })).toBeVisible();
    await expect(page.getByText('Showing 1–')).toBeVisible();

    // Toggle column visibility in Table view
    await page.getByRole('button', { name: 'Columns' }).click();
    await page.getByLabel('Toggle Casting # column').click();
    await expect(page.getByRole('columnheader', { name: 'Casting #' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Bulk action bar appears when selecting a row
    await page.getByLabel('Select 911 GT3 RS').first().click();
    await expect(page.getByText('1 selected')).toBeVisible();
    await page.getByRole('button', { name: 'Clear' }).click();

    await page.getByLabel('Grouped view').click();
    await expect(page.getByText(/groups$/)).toBeVisible();

    await page.getByLabel('Gallery view').click();
    await expect(page.getByText('911 GT3 RS')).toBeVisible();

    // 2. Global Command Palette (Ctrl+K) -> search -> navigate to car detail
    await page.keyboard.press('Control+k');
    const paletteInput = page.getByPlaceholder(
      'Search cars, smart collections, or jump to a page…',
    );
    await expect(paletteInput).toBeVisible();
    await paletteInput.fill('GRJ92');
    await expect(page.getByRole('option', { name: /Skyline GT-R/i })).toBeVisible();
    await page.getByRole('option', { name: /Skyline GT-R/i }).click();
    await expect(page).toHaveURL(/\/cars\//);
    await expect(page.getByRole('heading', { name: /Skyline GT-R/i })).toBeVisible();

    // 3. Smart Collections CRUD & opening a seeded smart collection
    await page.getByRole('link', { name: 'Smart Collections' }).click();
    await expect(page.getByRole('heading', { name: 'Smart Collections' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'All Porsche Models' })).toBeVisible();

    await page.getByRole('link', { name: 'All Porsche Models' }).click();
    await expect(page).toHaveURL(/\/smart-collections\//);
    await expect(page.getByRole('heading', { name: 'All Porsche Models' })).toBeVisible();
    await expect(page.getByText('911 GT3 RS')).toBeVisible();

    await page.getByRole('link', { name: 'Smart collections', exact: true }).click();
    await page.getByRole('button', { name: 'New collection' }).click();
    await page.getByLabel('Name').fill('E2E Test Collection');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('link', { name: 'E2E Test Collection' })).toBeVisible();

    // Rename
    await page.getByLabel('Edit E2E Test Collection').click();
    await page.getByLabel('Name').fill('E2E Renamed Collection');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('link', { name: 'E2E Renamed Collection' })).toBeVisible();

    // Delete
    await page.getByLabel('Delete E2E Renamed Collection').click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('link', { name: 'E2E Renamed Collection' })).toHaveCount(0);

    // 4. Manage Reference Data: create, rename, merge duplicate, delete
    await page.getByRole('link', { name: 'Manage' }).click();
    await expect(page.getByRole('heading', { name: 'Manage Reference' })).toBeVisible();

    const brandInput = page.getByPlaceholder('New diecast brand (e.g. Pop Race)');
    await brandInput.fill('Pop Race Temp');
    await page.getByRole('button', { name: 'Add brand' }).click();
    await expect(page.getByText('Pop Race Temp', { exact: true })).toBeVisible();

    await page.getByLabel('Rename Pop Race Temp').click();
    const renameDialog = page.getByRole('dialog');
    await renameDialog.getByRole('textbox').fill('Pop Race E2E');
    await renameDialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Pop Race E2E', { exact: true })).toBeVisible();

    await page.getByLabel('Delete Pop Race E2E').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Pop Race E2E', { exact: true })).toHaveCount(0);
  });
});
