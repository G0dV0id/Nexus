# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: customers.spec.ts >> Customer Management >> can add a new customer
- Location: e2e\customers.spec.ts:14:7

# Error details

```
TimeoutError: page.fill: Timeout 5000ms exceeded.
Call log:
  - waiting for locator('input[name="name"]')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - button "← Dashboard" [ref=e4] [cursor=pointer]
  - heading "Customers" [level=1] [ref=e5]
  - generic [ref=e6]:
    - heading "New Customer" [level=2] [ref=e7]
    - generic [ref=e8]:
      - textbox "Name" [ref=e9]
      - textbox "Phone" [ref=e10]
      - button "Add" [active] [ref=e11] [cursor=pointer]
  - textbox "Search..." [ref=e13]
  - generic [ref=e14]:
    - generic [ref=e16]: 0.0 hrs
    - generic [ref=e18]: 0.0 hrs
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { loginAdmin } from './helpers';
  3  | 
  4  | test.describe('Customer Management', () => {
  5  |   test.beforeEach(async ({ page }) => {
  6  |     await loginAdmin(page);
  7  |   });
  8  | 
  9  |   test('can navigate to customers page', async ({ page }) => {
  10 |     await page.goto('/customers');
  11 |     await expect(page).toHaveURL('/customers');
  12 |   });
  13 | 
  14 |   test('can add a new customer', async ({ page }) => {
  15 |     await page.goto('/customers');
  16 |     await page.waitForTimeout(1000);
  17 | 
  18 |     // Look for add/create new customer button
  19 |     const addBtn = page.locator('button:has-text("Add")').first();
  20 |     if (await addBtn.isVisible().catch(() => false)) {
  21 |       await addBtn.click();
> 22 |       await page.fill('input[name="name"]', 'Test Customer');
     |                  ^ TimeoutError: page.fill: Timeout 5000ms exceeded.
  23 |       await page.fill('input[name="phone"]', '555-0123');
  24 |       await page.click('button[type="submit"]');
  25 |       await page.waitForTimeout(500);
  26 |     }
  27 |   });
  28 | });
  29 | 
```