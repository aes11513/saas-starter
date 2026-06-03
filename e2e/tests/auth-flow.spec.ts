import { test, expect } from '@playwright/test';

test.describe('Demo sign-in flow', () => {
  test('Try demo lands on dashboard with KPI tiles', async ({ page }) => {
    await page.goto('/signin');
    await page.getByRole('button', { name: /try demo/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10_000 });
    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
    // KPI tiles render
    await expect(page.getByText(/total users/i)).toBeVisible();
  });
});
