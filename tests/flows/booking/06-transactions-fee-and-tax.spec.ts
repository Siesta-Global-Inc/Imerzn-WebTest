import { readCreatedBookings } from '@data/state/created-traveler';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { toCents } from '@pages/components/price-breakdown';
import { LocaliteTransactionFeeRows } from '@pages/localite/localite-transaction-fee-rows';
import { toMoney } from '@pages/traveler/my-bookings-page';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from '../../authed/_gate';

// Skip the whole file before fixtures load: the traveler/localite fixtures throw when the
// saved accounts (testdata/*/created-*.json) are missing, which a body-level skip cannot prevent.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * Booking flow step 6: Platform Fee and Sales Tax rows in the Transactions views (BKG-002).
 *
 * Selectors taken from imerzn-FrontEnd origin/main:
 *  - Localite View dialog: src/dashboard/sections/home/components/pages/transactionPage/sections/modals/ViewDetails.js
 *    (data-testid txn-platform-fee-row / txn-sales-tax-row, commit f648e31b; combined row "Sales Tax + Platform Fee" otherwise).
 *  - Traveler View dialog: .../tarvelerPages/transactionPages/modal/PaymentDetails.js ("Payment:" and "Completed").
 *    The traveler dialog has NO Platform Fee / Sales Tax rows in the source, so the traveler side checks that
 *    Payment = Sub Total + Sales Tax + Platform Fee recorded by BKG-001 (booking.prices).
 *  - Reused page objects: TransactionsPage, MyBookingsPage, DashboardPage, LocaliteTransactionsPage selectors.
 * UNVERIFIED: the dialog's Sub Total / Total text layout (read from innerText, same as LocaliteTransactionsPage).
 * Needs BKG-001 to have run for the saved traveler (testdata/traveler/created-bookings.json).
 */
test('BKG-002 | Transactions show Platform Fee and Sales Tax, and the amounts add up', { tag: ['@booking', '@traveler', '@localite', '@authed-new'] }, async ({
  page, session, traveler, localite, profileMenu, dashboardPage, myBookingsPage,
  transactionsPage, localiteTransactionsPage,
}) => {
  test.setTimeout(300_000);

  // Pre-setup: the paid bookings made by BKG-001, with the price rows recorded at booking time.
  const { paid } = await readCreatedBookings(traveler.email);
  const withPrices = paid.filter((b) => b.prices && b.amountPaid !== undefined);
  test.skip(withPrices.length === 0, 'No paid booking with a recorded price breakdown (BKG-001 has not run for this traveler).');
  test.info().annotations.push({ type: 'Traveler email', description: traveler.email });

  // Step 1: Traveler: find the Booking Id of each paid booking in My Bookings.
  const bookingIds: string[] = [];
  await step('Sign in as traveler and read the paid booking ids', async () => {
    await session.signIn(traveler);
    await expect(profileMenu.dashboardLink).toBeVisible({ timeout: 60_000 });
    await profileMenu.dashboardLink.click();
    await dashboardPage.sectionLink('My Bookings').click();
    await expect(page).toHaveURL(/\/dashboard\/my-bookings/);
    for (const booking of withPrices) {
      const row = await myBookingsPage.verifyBookingRow(booking, 'Ongoing');
      bookingIds.push(await myBookingsPage.bookingId(row));
    }
  });

  // Step 2: Traveler Transactions: View shows Payment = Sub Total + Sales Tax + Platform Fee.
  await step('Traveler: the payment total equals Sub Total + Sales Tax + Platform Fee', async () => {
    await dashboardPage.sectionLink('Transactions').click();
    await expect(page).toHaveURL(/\/dashboard\/transactions/);
    for (const [index, booking] of withPrices.entries()) {
      const prices = booking.prices!;
      expect(prices.totalAmountDue, 'Recorded Total = Sub Total + Sales Tax + Platform Fee')
        .toBe(toCents(prices.subTotal + prices.salesTax + prices.platformFee));
      await transactionsPage.verifyTransaction(bookingIds[index], booking);
      await transactionsPage.viewAndVerifyPayment(bookingIds[index], booking);
    }
  });

  // Step 3: Localite Transactions: View shows Platform Fee and Sales Tax rows when the API itemises them.
  await step('Sign in as localite', async () => {
    await session.signOut();
    await session.signIn(localite);
    await expect(profileMenu.dashboardLink).toBeVisible({ timeout: 60_000 });
    await profileMenu.dashboardLink.click();
    await dashboardPage.sectionLink('Transactions').click();
    await expect(page).toHaveURL(/\/dashboard\/transactions/);
  });

  await step('Localite: Platform Fee and Sales Tax rows match the traveler side', async () => {
    const view = new LocaliteTransactionFeeRows(page);
    for (const [index, booking] of withPrices.entries()) {
      const prices = booking.prices!;
      await localiteTransactionsPage.transactionRow(bookingIds[index])
        .getByRole('button', { name: 'View', exact: true }).click();
      const rows = await view.read();
      test.info().annotations.push({
        type: 'Fee rows',
        description: `${booking.date}: ${rows.itemised ? `${rows.platformFeeLabel} ${toMoney(rows.platformFee ?? 0)}, ${rows.salesTaxLabel} ${toMoney(rows.salesTax ?? 0)}` : 'combined row only (API did not itemise)'}`,
      });

      if (rows.itemised) {
        await expect(view.platformFeeRow).toContainText('Platform Fee');
        await expect(view.salesTaxRow).toContainText('Sales Tax');
        expect(rows.platformFee, 'Platform Fee').toBe(prices.platformFee);
        expect(rows.salesTax, 'Sales Tax').toBe(prices.salesTax);
        expect(rows.total, 'Total = Sub Total + Sales Tax + Platform Fee')
          .toBe(toCents(rows.subTotal + (rows.salesTax ?? 0) + (rows.platformFee ?? 0)));
      } else {
        // API did not itemise: the combined row still has to add up (same check as LBK-001).
        expect(rows.combined, 'Sales Tax + Platform Fee').toBe(toCents(prices.salesTax + prices.platformFee));
        expect(rows.total, 'Total = Sub Total + (Sales Tax + Platform Fee)').toBe(toCents(rows.subTotal + (rows.combined ?? 0)));
      }
      expect(rows.total, 'Total matches the traveler payment').toBe(prices.totalAmountDue);

      // The matching earnings row: Localite Earnings is shown for this booking (amount checked in LBK-001).
      await expect(view.dialog.getByText('Localite Earnings')).toBeVisible();
      await view.close();
    }
  });
});
