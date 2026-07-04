import { test, expect } from '@playwright/test';
import { loginAdmin, logout } from './helpers';

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
  });

  test('admin can login and navigate to dashboard', async ({ page }) => {
    await loginAdmin(page);
    expect(page.url()).toContain('/dashboard');
  });

  test('invalid credentials show error message', async ({ page }) => {
    await page.goto('/login');
    await page.waitForSelector('button[type="submit"]', { timeout: 5000 });
    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', 'wrongpin');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Invalid')).toBeVisible({ timeout: 5000 });
  });

  test('unauthenticated users can see login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('session persists after page refresh', async ({ page }) => {
    await loginAdmin(page);
    await page.reload();
    expect(page.url()).toContain('/dashboard');
  });
});
