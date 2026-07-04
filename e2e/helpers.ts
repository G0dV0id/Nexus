import { Page } from '@playwright/test';

export async function loginAdmin(page: Page): Promise<void> {
  await page.goto('/login');
  await page.waitForSelector('button[type="submit"]', { state: 'visible', timeout: 5000 });
  await page.fill('input[type="text"]', 'admin');
  await page.fill('input[type="password"]', '1234');
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard/, { timeout: 10000 });
}

export async function logout(page: Page): Promise<void> {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
