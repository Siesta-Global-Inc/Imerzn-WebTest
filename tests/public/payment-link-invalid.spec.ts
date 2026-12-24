import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

/*
 * PAY-001: the concierge payment link (/payment-link/:bookingId) must refuse a link it cannot match.
 * Source: FE pages/paymentLink/PaymentLinkPage.js. It reads :bookingId and ?token, asks the API for the
 * payment details, and on any failure shows "Invalid payment link" and no payment form.
 * Read-only: only a made-up booking id and a made-up token are used. Nothing is paid or created.
 * Dev prints the heading as "Invalid Payment Link", main as "Invalid payment link", so the match ignores case.
 */
test('PAY-001 | A payment link with an unknown booking or a bad token shows Invalid payment link and no payment form', { tag: ['@public', '@payment'] }, async ({
  page,
}) => {
  // The site's own error-log beacon (/askimerzn/client-error) fires when the lookup fails: that is telemetry, not a write.
  const telemetry = /google|doubleclick|googlesyndication|facebook|clarity|hotjar|\/askimerzn\/client-error/i;
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.method() !== 'OPTIONS' && !telemetry.test(request.url())) {
      writes.push(`${request.method()} ${request.url()}`);
    }
  });

  for (const [label, path] of [
    ['no token', '/payment-link/999999999'],
    ['bad token', '/payment-link/999999999?token=not-a-real-token'],
  ] as const) {
    await step(`Open the link with ${label}`, async () => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: 'Complete Your Booking' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: /^Invalid payment link$/i })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/may have expired or been used already/i)).toBeVisible();
    });

    await step(`No payment form is shown (${label})`, async () => {
      await expect(page.getByRole('button', { name: /^(pay|complete payment|confirm)/i })).toHaveCount(0);
      await expect(page.locator('iframe[name^="__privateStripeFrame"]')).toHaveCount(0);
    });
  }

  expect(writes, 'The page must not create or change anything').toEqual([]);
});
