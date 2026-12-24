/**
 * Known dev defects that make some tests fail for a reason outside the tests. Each test calls
 * test.fixme(KNOWN_TRAVELER_SIGNUP_BUG, KNOWN_TRAVELER_SIGNUP_BUG_REASON) first. Set RUN_KNOWN_ISSUES=true
 * to run them anyway, for example to check whether dev has been fixed.
 */
export const KNOWN_TRAVELER_SIGNUP_BUG = process.env.RUN_KNOWN_ISSUES !== 'true';

export const KNOWN_TRAVELER_SIGNUP_BUG_REASON =
  'Known dev defect (found 2026-12-24): traveler signup now shows the guide profile form and requires "Experiences I host", ' +
  'so the new traveler becomes a host account (menu has Dashboard/Profile/Referral, sidebar has My Experiences, ' +
  'no Wishlist, My Stories or Total Trips). Remove this once dev signs up travelers as travelers again.';

/** REF-001 needs a paid booking whose start time has passed; until one exists it cannot finish. */
export const KNOWN_REF_DATA_NOT_READY = process.env.RUN_KNOWN_ISSUES !== 'true';

export const KNOWN_REF_DATA_NOT_READY_REASON =
  'Test data not ready (2026-12-24): "Complete booking" appears only after a paid booking starts, and every paid Ongoing ' +
  'booking is still in the future. Remove this once one has started (or book and pay an earlier slot by hand), then run it.';
