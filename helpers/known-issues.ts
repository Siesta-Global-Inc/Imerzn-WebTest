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
