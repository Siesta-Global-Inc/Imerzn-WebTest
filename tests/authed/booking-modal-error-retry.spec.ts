import { readCreatedContent } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { InlineAvailabilityCalendar } from '@pages/traveler/inline-availability-calendar';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip the whole file before fixtures load: the traveler/localite fixtures throw when the
// saved accounts (testdata/*/created-*.json) are missing, which a body-level skip cannot prevent.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * BKG-004: when the availability / price request fails, the calendar shows an error with a retry control,
 * and the retry loads the calendar. No payment, no booking submit.
 *
 * Which request: the created experience is NATIVE. Its calendar loads from GET /user/native-availability/<id>/month
 * (src/components/main/experienceDetailsPage/sections/youDoSection/availabilityCalendar/useCalendarMonth.js,
 * endpoint in src/config/endpoints/index.js). The failure state is the calendar's role="alert" "We couldn't load dates
 * just now." with a "Try again" button (AvailabilityCalendar.js, calendarStrings.js error_title / try_again).
 * The Book Experience modal's own error + retry (data-testid="booking-dates-error", BookingExpModal.js) exists only
 * for Bokun listings under calendar_priced_dates_only_enabled, via GET /user/bokun-availabilities/<id>, so it cannot
 * be reached with the created native experience; this spec therefore tests the inline calendar on the details page.
 * Needs flag inline_availability_calendar_enabled ON (skips when the calendar is not shown).
 * UNVERIFIED: the exact 'Try again' / error wording on dev (develop branch), and that the page does not retry
 * the month request by itself.
 */
test('BKG-004 | A failed availability request shows an error with Try again, and retry loads the calendar', { tag: ['@traveler', '@booking', '@authed-new'] }, async ({
  page, session, traveler, localite, profileMenu, experiencesPage, experienceDetailsPage: detailsPage,
}) => {
  test.setTimeout(180_000);

  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run the setup tests first).');
  const calendar = new InlineAvailabilityCalendar(page);

  // Fail every month request until the test lets them through again.
  let failing = true;
  const failedUrls: string[] = [];
  const monthRequest = /\/user\/native-availability\/[^/]+\/month/;
  await page.route(monthRequest, async (route) => {
    if (failing) {
      failedUrls.push(route.request().url());
      await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'forced by test' }) });
    } else {
      await route.continue();
    }
  });

  await step('Sign in as traveler and open the experience', async () => {
    await session.signIn(traveler);
    await expect(profileMenu.profileImage).toBeVisible({ timeout: 60_000 });
    await experiencesPage.openExperiences();
    await experiencesPage.searchExperience(experienceTitle!);
    await experiencesPage.openExperience(experienceTitle!);
    await detailsPage.expectOpened(experienceTitle!);
  });

  await step('The failed request shows an error with a retry control', async () => {
    if (!(await calendar.errorAlert.isVisible().catch(() => false))) {
      await calendar.root.scrollIntoViewIfNeeded().catch(() => {});
    }
    await expect(
      calendar.errorAlert.or(calendar.grid),
      'The inline calendar did not show (flag inline_availability_calendar_enabled off?)',
    ).toBeVisible({ timeout: 30_000 });
    test.skip(failedUrls.length === 0, 'The page made no native-availability month request (calendar flag off or listing not supported).');
    await expect(calendar.errorAlert).toBeVisible();
    await expect(calendar.tryAgainButton).toBeVisible();
    await expect(calendar.grid).toHaveCount(0);
  });

  await step('Let requests through and click Try again: the calendar loads', async () => {
    failing = false;
    await page.unroute(monthRequest);
    await calendar.tryAgainButton.click();
    await calendar.expectLoaded();
    await expect(calendar.errorAlert).toHaveCount(0);
  });
});
