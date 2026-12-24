import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { LoginPage } from '@pages/auth/login-page';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

const partnerEmail = process.env.PARTNER_EMAIL;
const partnerPassword = process.env.PARTNER_PASSWORD;
test.skip(!partnerEmail || !partnerPassword, 'Needs a PARTNER account: set PARTNER_EMAIL and PARTNER_PASSWORD.');

/*
 * PRT-002: partner dashboard. Flag partner_portal_enabled (ON on dev for the footer link).
 * Source: FE dashboard/sections/sidenav/Sidenav.js (PARTNER sidebar: Dashboard, Earnings, Payouts,
 * Payout setup), routes/dashboardRoutes.js (index, earnings, payouts, payout-setup), partnerPages/*
 * (h1 "Welcome, <name>", "Earnings", "Payouts", "Payout setup"), layouts/footer/Footer.js
 * ("Become a Partner" -> /partner, hidden for TRAVELLER and while the flag is OFF).
 * Read-only: "Request payout" is never clicked. No saved session is used (login form each run).
 * UNVERIFIED: that a PARTNER lands on /dashboard after login, and that the footer renders on "/" for a PARTNER.
 */
test('PRT-002 | A partner sees the dashboard, earnings, payouts and payout setup, and the Become a Partner link', { tag: ['@partner', '@authed-new'] }, async ({
  page,
}) => {
  test.setTimeout(120_000);

  await step('Sign in as the partner', async () => {
    const login = new LoginPage(page);
    await login.open();
    await login.login(partnerEmail!, partnerPassword!);
    await page.waitForURL((url) => !/\/login/.test(url.pathname), { timeout: 60_000 });
  });

  await step('Dashboard home and the partner sidebar', async () => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: /^Welcome/ })).toBeVisible({ timeout: 30_000 });
    for (const name of ['Dashboard', 'Earnings', 'Payouts', 'Payout setup']) {
      await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
    }
  });

  await step('Earnings, Payouts and Payout setup pages open', async () => {
    for (const [path, heading] of [
      ['/dashboard/earnings', 'Earnings'],
      ['/dashboard/payouts', 'Payouts'],
      ['/dashboard/payout-setup', 'Payout setup'],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible({ timeout: 30_000 });
    }
    // Payouts page: the request button exists but is only looked at, never clicked.
    await page.goto('/dashboard/payouts');
    await expect(page.getByTestId('partner-request-card')).toBeVisible();
  });

  await step('Footer shows Become a Partner', async () => {
    await page.goto('/');
    const link = page.getByRole('contentinfo').getByRole('link', { name: 'Become a Partner' });
    await expect(link).toBeVisible({ timeout: 30_000 });
    await expect(link).toHaveAttribute('href', /\/partner$/);
  });
});
