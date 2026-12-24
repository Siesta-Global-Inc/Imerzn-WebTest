import { KNOWN_TRAVELER_SIGNUP_BUG, KNOWN_TRAVELER_SIGNUP_BUG_REASON } from '@helpers/known-issues';
import { readExperienceData } from '@data/localite/experience-data';
import { readCreatedContent } from '@data/state/created-localite';
import { saveCreatedBooking, type CreatedBooking } from '@data/state/created-traveler';
import { readBookingData, toSiteDate } from '@data/traveler/booking-data';
import { captureDataLayer, readDataLayer } from '@helpers/datalayer';
import { NEW_AUTHED } from '../../authed/_gate';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { toCents } from '@pages/components/price-breakdown';

/*
 * Booking flow step 1 of 5: the traveler books the experience created by tests/localite/create-experience.spec.ts.
 * The bookings are saved to testdata/traveler/created-bookings.json for steps 2-5.
 */
test.fixme(KNOWN_TRAVELER_SIGNUP_BUG, KNOWN_TRAVELER_SIGNUP_BUG_REASON);

test('BKG-001 | Traveler books the created experience: 2 paid (one with a promo code) and 2 pending', { tag: ['@booking', '@traveler', '@payment'] }, async ({
  page, session, traveler, localite, profileMenu, experiencesPage, bookingDialog, paymentDialog,
  experienceDetailsPage: detailsPage,
}) => {
  test.setTimeout(420_000);

  // Pre-setup: the latest experience, and booking data from booking.csv.
  const { experienceTitle } = await readCreatedContent(localite.email);
  if (!experienceTitle) {
    throw new Error(
      `No created experience recorded for ${localite.email}. ` +
      'Run the setup tests first (npm run test:setup).',
    );
  }
  const booking = await readBookingData();
  // Duration of the experience made by Create Experience (create-experience.csv).
  const durationHours = Number((await readExperienceData()).duration);
  test.info().annotations.push(
    { type: 'Traveler email', description: traveler.email },
    { type: 'Experience', description: experienceTitle },
    { type: 'Booking date', description: booking.date.toDateString() },
  );

  // Records window.dataLayer for GA4-002 (the purchase check below runs only when RUN_NEW_AUTHED=true).
  await captureDataLayer(page);

  // Step 1: Sign in as the traveler.
  await step('Sign in as traveler', async () => {
    await session.signIn(traveler);
    await expect(profileMenu.profileImage).toBeVisible({ timeout: 60_000 });
  });

  // Step 2: Experiences > search the experience > open it.
  await step('Search and open the experience', async () => {
    await experiencesPage.openExperiences();
    await experiencesPage.searchExperience(experienceTitle);
    await experiencesPage.openExperience(experienceTitle);
    await detailsPage.expectOpened(experienceTitle);
  });

  // Details of each booking, saved at the end for the My Bookings / Transactions test.
  let paidBooking: CreatedBooking | undefined;

  // Step 3: Book Experience: date (today + 1), start time, group size, note.
  await step('Fill in the booking form', async () => {
    await detailsPage.bookExperienceButton.click();
    await bookingDialog.expectOpen();
    await bookingDialog.selectDate(booking.date);
    const startTime = await bookingDialog.selectFirstStartTime();
    test.info().annotations.push({ type: 'Start time', description: startTime });
    await bookingDialog.fillGroupSizeAndNote(booking.groupSize, booking.note);

    const { localiteName, travelerName, location } = await bookingDialog.readFixedDetails();
    const prices = await bookingDialog.readPrices();
    paidBooking = {
      experienceTitle, localiteName, travelerName, location,
      date: toSiteDate(booking.date), startTime, durationHours,
      people: booking.groupSize, pricePerPerson: toCents(prices.amount / prices.people), notes: booking.note,
    };
  });

  // Step 4: Platform Fee = (%) x Sub Total, and Total Amount Due = Sub Total + Sales Tax + Platform Fee.
  await step('Verify Platform Fee and Total Amount Due', async () => {
    const prices = await bookingDialog.readPrices();
    expect(prices.people).toBe(booking.groupSize);
    expect(prices.platformFee, 'Platform Fee = (%) x Sub Total')
      .toBe(toCents((prices.platformFeePercent / 100) * prices.subTotal));
    expect(prices.totalAmountDue, 'Total Amount Due = Sub Total + Sales Tax + Platform Fee')
      .toBe(toCents(prices.subTotal + prices.salesTax + prices.platformFee));
  });

  // Step 5: Apply the promo code; Credit = credit per person x Group Size, Sub Total = Amount - Credit.
  await step('Apply promo code and verify Credit and Sub Total', async () => {
    await bookingDialog.applyPromoCode(booking.promoCode);
    const prices = await bookingDialog.readPrices();
    expect(prices.credit, `Credit = ${booking.creditPerPerson} x Group Size`)
      .toBe(toCents(booking.creditPerPerson * booking.groupSize));
    expect(prices.subTotal, 'Sub Total = Amount - Credit').toBe(toCents(prices.amount - prices.credit));
    expect(prices.platformFee, 'Platform Fee = (%) x Sub Total (after promo)')
      .toBe(toCents((prices.platformFeePercent / 100) * prices.subTotal));
    expect(prices.totalAmountDue, 'Total Amount Due = Sub Total + Sales Tax + Platform Fee (after promo)')
      .toBe(toCents(prices.subTotal + prices.salesTax + prices.platformFee));

    if (paidBooking) {
      const { amount, credit, subTotal, salesTax, platformFee, totalAmountDue } = prices;
      paidBooking.prices = { amount, credit, subTotal, salesTax, platformFee, totalAmountDue };
    }
  });

  // Step 6: Book, then check the Payment dialog total.
  await step('Book and verify the Payment dialog total', async () => {
    await bookingDialog.book();
    await paymentDialog.expectOpen();
    const prices = await paymentDialog.readPrices();
    if (paidBooking) {
      paidBooking.amountPaid = prices.totalAmountDue;
    }
    // Soft check: reported as a failure if wrong, but payment still continues.
    expect.soft(prices.totalAmountDue, 'Payment dialog: Total Amount Due = Sub Total + Sales Tax + Platform Fee')
      .toBe(toCents(prices.subTotal + prices.salesTax + prices.platformFee));
  });

  // Step 7: Card and billing address, then Pay.
  await step('Pay with card', async () => {
    await paymentDialog.fillCard(booking.card);
    await paymentDialog.fillBilling(booking.billing);
    await paymentDialog.payAndVerify();
  });

  /*
   * GA4-002 (gated, UNVERIFIED): the first paid booking pushes one GA4 `purchase` event after Stripe confirms.
   * Source: FE PaymentModal.js (trackGa4Purchase with transaction_id = the PaymentIntent id) and analytics/track.js.
   * The value comes from finalAmount; if it differs from the Payment dialog total this check will show it.
   */
  if (NEW_AUTHED) {
    await step('GA4-002: one purchase event with the PaymentIntent id and the paid total', async () => {
      const purchases = await readDataLayer(page, 'purchase');
      expect(purchases, 'exactly one purchase event for one payment').toHaveLength(1);
      const { ecommerce } = purchases[0];
      expect(ecommerce?.transaction_id, 'Stripe PaymentIntent id').toMatch(/^pi_/);
      expect(ecommerce?.currency).toBe('USD');
      expect(ecommerce?.items?.[0]?.item_id, 'item_id').toMatch(/\S/);
      expect(ecommerce?.items?.[0]?.item_brand).toBe('Imerzn');
      expect(ecommerce?.tax, 'tax is a number, 0 or more').toBeGreaterThanOrEqual(0);
      if (paidBooking?.amountPaid !== undefined) {
        expect(Math.round((ecommerce?.value ?? 0) * 100), 'value = Total Amount Due paid').toBe(paidBooking.amountPaid);
      }
      const all = await readDataLayer(page);
      const beginCheckout = all.findIndex((entry) => entry.event === 'begin_checkout');
      expect(beginCheckout, 'begin_checkout came first').toBeGreaterThanOrEqual(0);
      expect(beginCheckout).toBeLessThan(all.findIndex((entry) => entry.event === 'purchase'));
    });
  }

  // Record the paid booking for the My Bookings / Transactions test.
  if (paidBooking) {
    await saveCreatedBooking(traveler.email, 'paid', { ...paidBooking, paidOn: toSiteDate(new Date()) });
  }

  /**
   * Book the experience again: search and open it, fill in the form, then either pay
   * (card + billing, no promo code, no price checks) or close Payment so it stays pending.
   * Records the booking for the My Bookings / Transactions tests.
   */
  const bookAgain = async (
    label: string,
    details: { date: Date; groupSize: number; note: string },
    pay: boolean,
  ): Promise<void> => {
    await step(`${label}: search and open the experience`, async () => {
      await experiencesPage.openExperiences();
      await experiencesPage.searchExperience(experienceTitle);
      await experiencesPage.openExperience(experienceTitle);
      await detailsPage.expectOpened(experienceTitle);
    });

    let record: CreatedBooking | undefined;
    await step(`${label}: fill in the booking form`, async () => {
      await detailsPage.bookExperienceButton.click();
      await bookingDialog.expectOpen();
      await bookingDialog.selectDate(details.date);
      const startTime = await bookingDialog.selectFirstStartTime();
      await bookingDialog.fillGroupSizeAndNote(details.groupSize, details.note);

      const { localiteName, travelerName, location } = await bookingDialog.readFixedDetails();
      const prices = await bookingDialog.readPrices();
      const { amount, credit, subTotal, salesTax, platformFee, totalAmountDue } = prices;
      record = {
        experienceTitle, localiteName, travelerName, location,
        date: toSiteDate(details.date), startTime, durationHours,
        people: details.groupSize, pricePerPerson: toCents(amount / prices.people),
        notes: details.note,
        ...(pay ? { prices: { amount, credit, subTotal, salesTax, platformFee, totalAmountDue } } : {}),
      };
    });

    if (pay) {
      await step(`${label}: book and pay`, async () => {
        await bookingDialog.bookAndVerifyCreated();
        await paymentDialog.expectOpen();
        const prices = await paymentDialog.readPrices();
        await paymentDialog.fillCard(booking.card);
        await paymentDialog.fillBilling(booking.billing);
        await paymentDialog.payAndVerify();
        if (record) {
          record.amountPaid = prices.totalAmountDue;
          record.paidOn = toSiteDate(new Date());
        }
      });
    } else {
      await step(`${label}: book without paying`, async () => {
        await bookingDialog.bookAndVerifyCreated();
        await paymentDialog.expectOpen();
        await paymentDialog.cancel();
      });
    }

    if (record) {
      await saveCreatedBooking(traveler.email, pay ? 'paid' : 'pending', record);
    }
  };

  // Steps 8-10: pending booking (today + 2): book, then close Payment without paying.
  await bookAgain('Pending booking', booking.pending, false);

  // Steps 11-13: second paid booking (today + 3): no promo code, pay with card.
  await bookAgain('Paid booking 2', booking.paid2, true);

  // Steps 14-16: second pending booking (today + 4): book, then close Payment without paying.
  await bookAgain('Pending booking 2', booking.pending2, false);
});
