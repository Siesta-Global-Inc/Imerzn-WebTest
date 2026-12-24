import { readCreatedContent } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip the whole file before fixtures load: the traveler/localite fixtures throw when the
// saved accounts (testdata/*/created-*.json) are missing, which a body-level skip cannot prevent.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * BKG-003: a "price on request" date in the Book Experience calendar opens Message / Plan My Trip, not Book.
 * Flag: calendar_priced_dates_only_enabled (BE flag, must be ON on dev).
 *
 * Selectors taken from imerzn-FrontEnd origin/main:
 *  - src/components/popup/newBookingModal/BookingExpModal.js (handleStartDateChange sends an on-request pick to
 *    onPriceOnRequest; DatePicker highlight class react-datepicker__day--on-request; no-availability alert
 *    role="alert" with the heading "No upcoming availability", from src/i18n/uiStrings.js book_no_avail_title)
 *  - src/App.css (.react-datepicker__day--on-request)
 *  - src/utils/priceOnRequestContact.js (signed-in traveler with a native host goes to /dashboard/messages,
 *    otherwise /contact-us)
 *  - Reused page object: BookExperienceDialog, ExperienceDetailsPage.
 * UNVERIFIED: whether dev has an on-request date in the next 3 months for the created (native) experience; native
 * on-request dates only reach the modal after the inline calendar has loaded those months (nativeOnRequestDates).
 */
test('BKG-003 | A price-on-request date opens Message / Plan My Trip, and no "no availability" banner shows', { tag: ['@traveler', '@booking', '@authed-new'] }, async ({
  page, session, traveler, localite, profileMenu, experiencesPage, experienceDetailsPage: detailsPage, bookingDialog,
}) => {
  test.setTimeout(180_000);

  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run the setup tests first).');

  await step('Sign in as traveler and open the experience', async () => {
    await session.signIn(traveler);
    await expect(profileMenu.profileImage).toBeVisible({ timeout: 60_000 });
    await experiencesPage.openExperiences();
    await experiencesPage.searchExperience(experienceTitle!);
    await experiencesPage.openExperience(experienceTitle!);
    await detailsPage.expectOpened(experienceTitle!);
  });

  const onRequestDay = page.locator('.react-datepicker__day--on-request').first();
  await step('Open the booking calendar and look for a price-on-request date', async () => {
    await detailsPage.bookExperienceButton.click();
    await bookingDialog.expectOpen();
    await bookingDialog.dateInput.click();
    // Look through the next 3 months for a grey on-request day.
    for (let i = 0; i < 3 && !(await onRequestDay.isVisible()); i += 1) {
      await page.getByRole('button', { name: 'Next Month' }).click();
    }
  });
  test.skip(!(await onRequestDay.isVisible()), 'The calendar shows no price-on-request date in the next 3 months (flag off, or no such date on this experience).');

  await step('No "no availability" banner is shown over the on-request date', async () => {
    await expect(bookingDialog.dialog.getByRole('alert').filter({ hasText: 'No upcoming availability' })).toHaveCount(0);
  });

  await step('Picking it opens Message / Plan My Trip instead of Book', async () => {
    await onRequestDay.click();
    await expect(page).toHaveURL(/\/dashboard\/messages|\/contact-us/, { timeout: 30_000 });
    // No booking request was made: the Payment dialog never opened.
    await expect(page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Payment' }) })).toHaveCount(0);
  });
});
