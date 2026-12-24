import { readAuthData } from '@data/common/auth-data';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { AdminBookingHistoryPage } from '@pages/admin/admin-portal-pages';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * ADM-003: admin Booking History. Source: AP pages/booking-history/index.js (data-testid active-filters-bar
 * "Filters on:" with button "Clear all filters", Booking Id header sort -> request &sort_by=id&sort_order=desc|asc,
 * source chips All Sources / Native / Bokun ...), ResendEmailsMenu.js (button "Resend Confirmation Emails" opens a
 * menu with "Resend to Traveller" / "Resend to Localite" / "Resend to Both"; picking one opens a confirm dialog with
 * Cancel and Send, data-testid resend-confirm-dialog).
 * The confirm dialog is cancelled: "Send" is never clicked, so no email goes out.
 * UNVERIFIED: the Booking Id header locator, the eye icon locator, and that the first booking is a paid one (an
 * unpaid booking shows Send Payment Link instead of the resend button; the test skips then).
 */
test('ADM-003 | Booking history sorts by Booking Id and shows Filters on; resend dialog offers traveller, localite, both', { tag: ['@admin', '@authed-new'] }, async ({
  page, adminLoginPage,
}) => {
  test.setTimeout(120_000);
  const auth = await readAuthData();
  const history = new AdminBookingHistoryPage(page);

  await step('Sign in to the admin portal and open Booking History', async () => {
    await adminLoginPage.open();
    await adminLoginPage.login(auth.adminEmail, auth.adminPassword);
    await history.open();
  });

  await step('Booking Id header sorts on the server', async () => {
    const sorted = page.waitForRequest((request) => /[?&]sort_by=id&sort_order=desc/.test(request.url()));
    await history.bookingIdSort.getByRole('button').or(history.bookingIdSort).first().click();
    await sorted;
  });

  await step('A filter shows the Filters on bar, Clear all removes it', async () => {
    await history.sourceNative.click();
    await expect(history.filtersBar).toContainText('Filters on:');
    await expect(history.filtersBar).toContainText('Source: NATIVE');
    await history.clearAll.click();
    await expect(history.filtersBar).toBeHidden();
  });

  await step('Resend dialog offers traveller, localite and both, and Cancel sends nothing', async () => {
    const posts: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && /resend-confirmation-emails/.test(request.url())) posts.push(request.url());
    });

    await history.openFirstBooking();
    const resend = page.getByTestId('resend-emails-button');
    const hasResend = await resend.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
    test.skip(!hasResend, 'First booking has no Resend Confirmation Emails button (unpaid booking).');

    await resend.click();
    for (const value of ['traveller', 'localite', 'both']) {
      await expect(page.getByTestId(`resend-option-${value}`)).toBeVisible();
    }
    await expect(page.getByTestId('resend-option-traveller')).toHaveText('Resend to Traveller');
    await expect(page.getByTestId('resend-option-localite')).toHaveText('Resend to Localite');
    await expect(page.getByTestId('resend-option-both')).toHaveText('Resend to Both');

    await page.getByTestId('resend-option-traveller').click();
    const dialog = page.getByTestId('resend-confirm-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Traveller:');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    expect(posts, 'Cancel must not send the email').toEqual([]);
  });
});
