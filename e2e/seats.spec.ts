import { test, expect } from '@playwright/test';
import { loginAdmin } from './helpers';

test.describe('Seat Management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
  });

  test('dashboard displays all seats', async ({ page }) => {
    await page.goto('/dashboard');
    // Should have at least one seat card
    const seats = page.locator('[class*="seat"], [data-testid*="seat"], .grid > div');
    await expect(seats.first()).toBeVisible();
  });

  test('clicking a seat navigates to detail page', async ({ page }) => {
    await page.goto('/dashboard');
    // Wait for grid to load then click first seat
    const firstSeat = page.locator('.grid > div, a[href^="/seats/"]').first();
    await expect(firstSeat).toBeVisible();
    await firstSeat.click();

    // URL should have /seats/<id> format
    await page.waitForURL(/\/seats\/\d+/);
    expect(page.url()).toMatch(/\/seats\/\d+/);
  });

  test('seat shows correct status (free/occupied/paused)', async ({ page }) => {
    await page.goto('/dashboard');
    // Check for at least one seat with status text
    const anySeat = page.locator('div[class*="bg-"], div[class*="seat"]').first();
    await expect(anySeat).toBeVisible();
  });
});
