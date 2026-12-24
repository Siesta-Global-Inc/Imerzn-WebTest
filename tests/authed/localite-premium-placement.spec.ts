import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip before fixtures load: the localite fixture throws when the saved account is missing.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * PRM-002: Premium Placement inside the localite dashboard (/dashboard/premium-placement).
 * Source: FE dashboard/.../premiumPlacementPage/PremiumPlacementPage.jsx and sidenav/Sidenav.js (link in the
 * GUIDE block). A non-subscriber sees "You don't have a Premium Placement subscription yet" and the tier cards;
 * a subscriber sees the current tier. The tier buttons start a Stripe checkout, so they are never clicked.
 * UNVERIFIED: the exact tier card button names inside the dashboard, and whether the dev localite subscribes.
 */
test('PRM-002 | A localite opens Premium Placement from the dashboard and sees either the tiers or the current plan', { tag: ['@localite', '@premium', '@authed-new'] }, async ({
  page, session, localite,
}) => {
  test.setTimeout(120_000);
  const checkoutRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /checkout|subscription|stripe/i.test(request.url())) checkoutRequests.push(request.url());
  });

  await step('Sign in as the localite and open the page from the sidebar link', async () => {
    await session.signIn(localite);
    await page.goto('/dashboard');
    await page.getByRole('link', { name: /premium placement/i }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/premium-placement/);
  });

  await step('Shows the tiers for a non-subscriber, or the current tier for a subscriber', async () => {
    const noPlan = page.getByText(/don't have a Premium Placement subscription yet/i);
    const hasPlan = page.getByText(/current (tier|plan)|your (tier|plan)/i);
    await expect(noPlan.or(hasPlan).first()).toBeVisible({ timeout: 30_000 });
    if (await noPlan.first().isVisible()) {
      for (const tier of ['Preferred Partner', 'Regional Anchor', 'Exclusive Regional Flagship']) {
        await expect(page.getByText(tier, { exact: false }).first()).toBeVisible();
      }
    }
  });

  expect(checkoutRequests, 'Looking at the page must not start a checkout').toEqual([]);
});
