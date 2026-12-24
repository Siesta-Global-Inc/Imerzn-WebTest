import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip before fixtures load: the localite fixture throws when the saved account is missing.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * LOC-002: the localite Payouts page (/dashboard/payouts), Stripe Connect.
 * Source: FE dashboard/.../payoutsPage/Payouts.js. The page shows one of four states depending on the account
 * and the pilot flag: disabled ("Payouts are currently disabled"), waitlist ("You're on the waitlist"),
 * onboarding ("Add bank via Stripe", data-testid imz991-add-bank, or "Finish Stripe onboarding"), or the
 * connected view with the tabs "Eligible bookings" and a history tab.
 * Read-only: the Stripe onboarding and request buttons are looked at, never clicked, so no Stripe account is made.
 * UNVERIFIED: which of the four states the dev localite is in; the spec accepts any of them and only fails
 * on a blank page, a crash, or a missing Payouts heading.
 */
test('LOC-002 | A localite opens Payouts and sees exactly one valid state, with no Stripe call started', { tag: ['@localite', '@payouts', '@authed-new'] }, async ({
  page, session, localite,
}) => {
  test.setTimeout(120_000);
  const stripeNavigations: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame() && /stripe\.com/i.test(frame.url())) stripeNavigations.push(frame.url());
  });

  await step('Sign in as the localite and open Payouts', async () => {
    await session.signIn(localite);
    await page.goto('/dashboard/payouts');
    await expect(page.getByRole('heading', { level: 2, name: 'Payouts', exact: true })).toBeVisible({ timeout: 30_000 });
  });

  await step('Exactly one of the four states is shown', async () => {
    const states = {
      disabled: page.getByRole('heading', { name: 'Payouts are currently disabled' }),
      waitlist: page.getByRole('heading', { name: /on the waitlist/i }),
      onboarding: page.getByTestId('imz991-add-bank').or(page.getByRole('heading', { name: 'Finish Stripe onboarding' })),
      connected: page.getByRole('button', { name: 'Eligible bookings' }),
    };
    await expect.poll(async () => {
      let visible = 0;
      for (const locator of Object.values(states)) if (await locator.first().isVisible()) visible += 1;
      return visible;
    }, { timeout: 30_000 }).toBe(1);
  });

  await step('The page shows no error banner', async () => {
    await expect(page.getByText(/failed to load status/i)).toHaveCount(0);
  });

  expect(stripeNavigations, 'Opening the page must not leave for Stripe').toEqual([]);
});
