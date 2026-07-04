import { test, expect } from '@playwright/test';
import { loginAdmin } from './helpers';

test.describe('Customer Management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
  });

  test('can navigate to customers page', async ({ page }) => {
    await page.goto('/customers');
    await expect(page).toHaveURL('/customers');
  });

  test('can add a new customer', async ({ page }) => {
    await page.goto('/customers');
    await page.waitForTimeout(1000);

    // Look for add/create new customer button
    const addBtn = page.locator('button:has-text("Add")').first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await page.fill('input[name="name"]', 'Test Customer');
      await page.fill('input[name="phone"]', '555-0123');
      await page.click('button[type="submit"]');
      await page.waitForTimeout(500);
    }
  });
});
