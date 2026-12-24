import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('AUTH-006 | Logged-out visitor on a dashboard page is sent to sign up or login, with no token error', { tag: ['@public', '@auth'] }, async ({
  page,
}) => {
  // Step 1: Open a dashboard page with no session.
  await step('Open /dashboard/settings as a guest', async () => {
    await page.goto('/dashboard/settings', { waitUntil: 'domcontentloaded' });
  });

  // Step 2: The app leaves the dashboard and shows a signup or login form.
  await step('Guest lands on signup or login', async () => {
    await expect(page).toHaveURL(/\/(signup|login)/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  // Step 3: No raw API error reaches the page.
  await step('No "Access token is required" text', async () => {
    await expect(page.getByText(/Access token is required/i)).toHaveCount(0);
  });
});
