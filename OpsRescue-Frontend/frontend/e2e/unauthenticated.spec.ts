import { test, expect } from '@playwright/test';

test.describe('unauthenticated access', () => {
  test('protected events API rejects an anonymous request', async ({ request }) => {
    const response = await request.get('/api/events');
    expect([401, 403]).toContain(response.status());
  });

  test('frontend serves a response without exposing a secret-bearing token', async ({ page }) => {
    const response = await page.goto('/');
    expect(response).not.toBeNull();
    expect((await page.locator('body').innerText()).toLowerCase()).not.toContain('jwt_key');
  });
});
