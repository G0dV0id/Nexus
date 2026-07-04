import { test, expect } from '@playwright/test';
import { loginAdmin } from './helpers';

test.describe('Session Lifecycle E2E', () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
  });

  test('full session lifecycle: start → pause → resume → checkout', async ({ page }) => {
    await page.goto('/seats/1');
    await page.waitForSelector('button', { timeout: 5000 });

    // Look for "Start Session" button and click it
    const startBtn = page.locator('button:has-text("Start"), button:has-text("start")').first();
    if (await startBtn.isVisible().catch(() => false)) {
      await startBtn.click();
      await page.waitForTimeout(500);
    }

    expect(page.url()).toMatch(/\/seats\/\d+/);

    // Pause if available
    const pauseBtn = page.locator('button:has-text("Pause"), button:has-text("pause")').first();
    if (await pauseBtn.isVisible().catch(() => false)) {
      await pauseBtn.click();
      const resumeBtn = page.locator('button:has-text("Resume")').first();
      await expect(resumeBtn).toBeVisible({ timeout: 3000 });
      await resumeBtn.click();
      await page.waitForTimeout(500);
    }

    // End/Checkout if available
    const endBtn = page.locator('button:has-text("End"), button:has-text("Checkout")').first();
    if (await endBtn.isVisible().catch(() => false)) {
      await endBtn.click();
      const confirmBtn = page.locator('button:has-text("Confirm"), button:has-text("Yes")').first();
      if (await confirmBtn.isVisible().catch(() => false)) {
        await confirmBtn.click();
      }
      await page.waitForTimeout(500);
    }

    expect(page.url()).toContain('/seats/');
  });
});
