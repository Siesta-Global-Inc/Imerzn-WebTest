import { readCreatedContent } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { toCents } from '@pages/components/price-breakdown';
import { InlineAvailabilityCalendar } from '@pages/traveler/inline-availability-calendar';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip the whole file before fixtures load: the traveler/localite fixtures throw when the
// saved accounts (testdata/*/created-*.json) are missing, which a body-level skip cannot prevent.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

const GUESTS = 2;

/*
 * BKG-005: the per-person price on the calendar for a date equals the price breakdown's per-person price,
 * and Amount = price x guests (before promo and fees). Stops before payment; nothing is booked.
 *
 * Selectors taken from imerzn-FrontEnd origin/main:
 *  - Inline calendar: src/components/main/experienceDetailsPage/sections/youDoSection/availabilityCalendar/AvailabilityCalendar.js
 *    (button[data-iso], aria-label "..., available, from $90.00 per person" from calendarStrings a11y_price_from_pp)
 *  - Modal breakdown rows "Amount (N people)", "Total Amount Due": src/components/popup/newBookingModal/BookingExpModal.js,
 *    read by the existing PriceBreakdown component (pages/components/price-breakdown.ts) via BookExperienceDialog.readPrices().
 *    The modal shows only the party Amount (no per-person row), so the per-person price is Amount / people.
 * UNVERIFIED: the English aria-label wording on dev; that the chosen date is also bookable in the modal with a
 * start time; that the calendar price is for the same guest count (a tiered or per-group price skips the test).
 */
test('BKG-005 | Calendar price per person matches the booking breakdown', { tag: ['@traveler', '@booking', '@authed-new'] }, async ({
  page, session, traveler, localite, profileMenu, experiencesPage, experienceDetailsPage: detailsPage, bookingDialog,
}) => {
  test.setTimeout(180_000);

  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run the setup tests first).');
  const calendar = new InlineAvailabilityCalendar(page);

  await step('Sign in as traveler and open the experience', async () => {
    await session.signIn(traveler);
    await expect(profileMenu.profileImage).toBeVisible({ timeout: 60_000 });
    await experiencesPage.openExperiences();
    await experiencesPage.searchExperience(experienceTitle!);
    await experiencesPage.openExperience(experienceTitle!);
    await detailsPage.expectOpened(experienceTitle!);
  });

  // Step 2: read the calendar's price for an available date.
  let day: { iso: string; pricePerPerson: number } | undefined;
  await step('Read the calendar price of an available date', async () => {
    await calendar.expectLoaded();
    day = await calendar.firstPricedDay();
  });
  test.skip(!day, 'The calendar shows no per-person price on any open date (uniform, per-group, or unpriced listing).');
  const { iso, pricePerPerson } = day!;
  const [year, month, dayOfMonth] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, dayOfMonth);
  test.info().annotations.push({ type: 'Calendar price', description: `${iso}: $${pricePerPerson} per person` });

  // Step 3: open the booking modal, pick the same date and guests; stop before Book.
  await step('Open the booking modal on that date', async () => {
    await detailsPage.bookExperienceButton.click();
    await bookingDialog.expectOpen();
    await bookingDialog.selectDate(date);
    await bookingDialog.selectFirstStartTime();
    await bookingDialog.fillGroupSizeAndNote(GUESTS, 'Automated check of the price breakdown. Not a real booking request.');
  });

  // Step 4: breakdown per-person price = calendar price; Amount = price x guests.
  await step('Breakdown matches the calendar price', async () => {
    const prices = await bookingDialog.readPrices();
    expect(prices.people).toBe(GUESTS);
    expect(prices.credit, 'No promo code applied').toBe(0);
    expect(toCents(prices.amount / prices.people), 'Breakdown price per person = calendar price').toBe(pricePerPerson);
    expect(prices.amount, 'Amount = price per person x guests').toBe(toCents(pricePerPerson * GUESTS));
    expect(prices.subTotal, 'Sub Total = Amount (no promo)').toBe(prices.amount);
    expect(prices.totalAmountDue, 'Total = Sub Total + Sales Tax + Platform Fee')
      .toBe(toCents(prices.subTotal + prices.salesTax + prices.platformFee));
  });

  // Stop: the modal is left open; the test never clicks Book, so no booking or payment is made.
  await expect(page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Payment' }) })).toHaveCount(0);
});
