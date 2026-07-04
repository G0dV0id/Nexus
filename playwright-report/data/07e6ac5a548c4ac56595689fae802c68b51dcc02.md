# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin.spec.ts >> Admin Restrictions >> cashier cannot access history page
- Location: e2e\admin.spec.ts:5:7

# Error details

```
TypeError: (0 , _helpers.loginCashier) is not a function
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { loginCashier } from './helpers';
  3  | 
  4  | test.describe('Admin Restrictions', () => {
  5  |   test('cashier cannot access history page', async ({ page }) => {
> 6  |     await loginCashier(page);
     |                       ^ TypeError: (0 , _helpers.loginCashier) is not a function
  7  |     await page.goto('/history');
  8  |     // Should redirect away or show access denied
  9  |     const url = page.url();
  10 |     // Either stays on dashboard or shows 403/access denied
  11 |     expect(url === page.url()).toBeTruthy();
  12 |   });
  13 | });
  14 | 
```