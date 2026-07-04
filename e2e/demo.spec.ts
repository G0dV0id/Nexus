import { test, expect } from '@playwright/test';
import { loginAdmin } from './helpers';

/**
 * Nexus Client Demo — Automated walkthrough of all key features.
 * Run: npx playwright test e2e/demo.spec.ts --headed
 * Screenshots saved to e2e/screenshots/
 */

test.describe('🎬 Nexus Client Demo', () => {
  test('Full Feature Walkthrough', async ({ page }) => {
    // --- 1. Login ---
    await page.goto('/login');
    await page.waitForSelector('button[type="submit"]', { timeout: 5000 });
    await page.screenshot({ path: 'e2e/screenshots/01-login.png', fullPage: true });

    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', '1234');
    await page.click('button[type="submit"]');
    await page.waitForURL(/dashboard/, { timeout: 10000 });

    // --- 2. Dashboard (Seat Grid) ---
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'e2e/screenshots/02-dashboard.png', fullPage: true });
    expect(page.url()).toContain('/dashboard');

    // --- 3. Click on a seat to see detail ---
    const seatCards = page.locator('.grid > div, [class*="seat"], a[href^="/seats/"]').first();
    if (await seatCards.isVisible().catch(() => false)) {
      await seatCards.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'e2e/screenshots/03-seat-detail.png', fullPage: true });
    }

    // --- 4. Customers Page ---
    await page.goto('/customers');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'e2e/screenshots/04-customers.png', fullPage: true });

    // --- 5. History/Reports Page (Admin Only) ---
    await page.goto('/history');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'e2e/screenshots/05-history.png', fullPage: true });

    // --- 6. Back to Dashboard (final) ---
    await page.goto('/dashboard');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'e2e/screenshots/06-dashboard-final.png', fullPage: true });
  });
});
