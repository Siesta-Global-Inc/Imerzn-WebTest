/**
 * Gate for the new logged-in specs in tests/authed/ and tests/flows/booking/06-*.
 * Their selectors were taken from the front-end source and not yet run against dev, so they are
 * skipped unless RUN_NEW_AUTHED=true. Turn it on only after checking the selectors on dev.
 */
export const NEW_AUTHED = process.env.RUN_NEW_AUTHED === 'true';

export const NEW_AUTHED_SKIP_MESSAGE = 'Unverified new spec: set RUN_NEW_AUTHED=true to run';
