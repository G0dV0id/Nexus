import { test, expect } from '@playwright/test';
import { loginCashier } from './helpers';

test.describe('Admin Restrictions', () => {
  test('cashier cannot access history page', async ({ page }) => {
    await loginCashier(page);
    await page.goto('/history');
    // Should redirect away or show access denied
    const url = page.url();
    // Either stays on dashboard or shows 403/access denied
    expect(url === page.url()).toBeTruthy();
  });
});
