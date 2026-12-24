import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { LoginPage } from '@pages/auth/login-page';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

const affiliateEmail = process.env.AFFILIATE_EMAIL;
const affiliatePassword = process.env.AFFILIATE_PASSWORD;
test.skip(!affiliateEmail || !affiliatePassword, 'Needs an AFFILIATE account: set AFFILIATE_EMAIL and AFFILIATE_PASSWORD.');

/*
 * AFF-001: affiliate dashboard (/dashboard and /dashboard/affiliate, role AFFILIATE).
 * Source: FE pages/AffiliateDashboard.js and routes/dashboardRoutes.js (index and "affiliate" both render
 * AffiliateDashboard). Sections: stats header (#aff-home), "Tracking Links" table with the columns Pending, Held,
 * Paid, "Payout status". Commission was fixed in BE #2772 (a link earned 0%), so the table must show real columns.
 * Read-only: no link is created, copied or deleted, and no payout is touched.
 * UNVERIFIED: that an AFFILIATE lands on /dashboard after login, and the section switching (the page uses
 * activeSection state, reached through the sidebar or hash anchors such as #aff-links).
 */
test('AFF-001 | An affiliate opens the dashboard and the explicit /dashboard/affiliate deep link, and sees the stats and tracking links', { tag: ['@affiliate', '@authed-new'] }, async ({
  page,
}) => {
  test.setTimeout(120_000);

  await step('Sign in as the affiliate', async () => {
    const login = new LoginPage(page);
    await login.open();
    await login.login(affiliateEmail!, affiliatePassword!);
    await page.waitForURL((url) => !/\/login/.test(url.pathname), { timeout: 60_000 });
  });

  await step('The dashboard home shows the stats header', async () => {
    await page.goto('/dashboard');
    await expect(page.locator('#aff-home')).toBeVisible({ timeout: 30_000 });
  });

  await step('The /dashboard/affiliate deep link opens the same dashboard, not a 404', async () => {
    await page.goto('/dashboard/affiliate');
    await expect(page.locator('#aff-home')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: /^404$/ })).toHaveCount(0);
  });

  await step('Tracking Links lists the commission columns', async () => {
    await page.goto('/dashboard/affiliate#aff-links');
    const heading = page.getByRole('heading', { level: 2, name: 'Tracking Links' });
    const firstLinkPrompt = page.getByRole('heading', { name: /ship your first tracking link/i });
    await expect(heading.or(firstLinkPrompt).first()).toBeVisible({ timeout: 30_000 });
    if (await heading.isVisible()) {
      for (const column of ['Pending', 'Held', 'Paid']) {
        await expect(page.getByRole('columnheader', { name: column })).toBeVisible();
      }
    }
  });
});
