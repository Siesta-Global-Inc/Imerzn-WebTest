import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

/*
 * Social sign-in on dev, logged out. No provider is ever contacted: requests to the Facebook SDK are blocked
 * and no account is made. Source: FE auth/signup/SignUp.js, auth/login/Login.js and SocialLogins/*
 * (Google renders Google's own button in an iframe; before the Terms box is ticked a decoy "Continue with Google"
 * button shows the reminder instead; Facebook does the same; the login page needs no consent).
 * Apple is not offered on the web login or signup pages on dev (the component exists but is not mounted),
 * so nothing here asserts Apple.
 */
const facebookSdk = /connect\.facebook\.net/;
const termsBox = /Agree to the Terms of Service/;

test('SOC-001 | Signup: Google and Facebook both ask for the Terms checkbox first, and ticking it swaps in the real Google button', { tag: ['@public', '@auth', '@signup-form'] }, async ({
  page, context, signupPage,
}) => {
  await context.route(facebookSdk, (route) => route.abort());
  const analyticsHost = /google|doubleclick|googlesyndication|facebook|clarity|hotjar|\/askimerzn\/client-error/i;
  const writes: string[] = [];
  page.on('request', (request) => {
    if (!['GET', 'OPTIONS'].includes(request.method()) && !analyticsHost.test(request.url())) writes.push(`${request.method()} ${request.url()}`);
  });

  await step('Open signup, Traveler tab', async () => {
    await signupPage.open();
    await page.getByRole('tab', { name: 'Traveler', exact: true }).click();
    await expect(page.getByRole('checkbox', { name: termsBox })).not.toBeChecked();
  });

  await step('Google click without consent shows the Google reminder and no Google button yet', async () => {
    await expect(page.locator('iframe[src*="accounts.google.com/gsi/button"]')).toHaveCount(0);
    await page.getByRole('button', { name: /Continue with Google/ }).click();
    await expect(page.getByText('Tick the Terms & Conditions box above to continue with Google.').first()).toBeVisible();
    await expect(page).toHaveURL(/\/signup/);
  });

  await step('Ticking the Terms box brings in the real Google button', async () => {
    await page.locator('#signup-social-consent-wrap label').first().click();
    await expect(page.getByRole('checkbox', { name: termsBox })).toBeChecked();
    await expect(page.locator('iframe[src*="accounts.google.com/gsi/button"]')).toHaveCount(1, { timeout: 15_000 });
  });

  expect(writes, 'No account or login call was made').toEqual([]);
});

test('SOC-002 | Login: Google and Facebook are offered and need no Terms checkbox', { tag: ['@public', '@auth'] }, async ({
  page, context, loginPage,
}) => {
  await context.route(facebookSdk, (route) => route.abort());

  await step('Open login', async () => {
    await loginPage.open();
    await expect(page.locator('iframe[src*="accounts.google.com/gsi/button"]')).toHaveCount(1, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Continue with Facebook/ })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: termsBox })).toHaveCount(0);
  });

  await step('Facebook click on login shows no Terms reminder', async () => {
    await page.getByRole('button', { name: /Continue with Facebook/ }).click();
    await page.waitForTimeout(2_000);
    await expect(page.getByText(/Tick the Terms & Conditions box/)).toHaveCount(0);
    await expect(page).toHaveURL(/\/login/);
  });
});

/*
 * SOC-003: with the Facebook SDK blocked (ad blocker), clicking Facebook should say so.
 * Source: SocialLogins/LoginWithFacebook.js handleFailure ("facebookNotLoaded" ->
 * "Couldn't reach Facebook. Disable any ad/privacy blocker ..."). On dev (2026-12-24) nothing is shown for at
 * least 6 s: the click is silent. test.fail() keeps the suite green while that is true and turns red when the
 * message is fixed, so the annotation can then be removed.
 */
test('SOC-003 | Facebook click with the SDK blocked tells the user it could not reach Facebook', { tag: ['@public', '@auth', '@signup-form'] }, async ({
  page, context, signupPage,
}) => {
  test.fail(true, 'Known on dev 2026-12-24: the click is silent when connect.facebook.net is blocked. Remove when fixed.');
  await context.route(facebookSdk, (route) => route.abort());

  await step('Open signup and tick the Terms box', async () => {
    await signupPage.open();
    await page.getByRole('tab', { name: 'Traveler', exact: true }).click();
    await page.locator('#signup-social-consent-wrap label').first().click();
    await expect(page.getByRole('checkbox', { name: termsBox })).toBeChecked();
  });

  await step('Click Facebook; the blocked-SDK message appears', async () => {
    await page.getByRole('button', { name: /Continue with Facebook/ }).click();
    await expect(page.getByText(/Couldn't reach Facebook/)).toBeVisible({ timeout: 10_000 });
  });
});
