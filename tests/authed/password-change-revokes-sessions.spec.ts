import { autoCloseNewsletterPopup } from '@pages/components/newsletter-popup';
import { readAuthData } from '@data/common/auth-data';
import { saveCreatedTraveler } from '@data/state/created-traveler';
import { expect, test } from '@fixtures/test';
import { forgetSession } from '@fixtures/session';
import { step } from '@helpers/step';
import { LoginPage } from '@pages/auth/login-page';
import { ProfileMenu } from '@pages/components/profile-menu';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip the whole file before fixtures load: the traveler/localite fixtures throw when the
// saved accounts (testdata/*/created-*.json) are missing, which a body-level skip cannot prevent.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * AUTH-007: changing the password in one browser signs the traveler out in a second browser.
 *
 * Selectors reused (not changed) from SET-001 / SettingsPage: Settings > Change Password dialog
 * (input[name="oldpassword" | "password" | "cpassword"], "Update Password"), LoginPage, ProfileMenu.
 * Signed-out check copies Session.signedOutIndicator (fixtures/session.ts): banner link "Login" / "Sign in / Sign up",
 * or the login form's password field. No FE source file was needed.
 * UNVERIFIED: that dev's BE revokes OTHER sessions on password change (BE #2759 session revoke) and keeps the
 * changing session alive; the revert step logs in again if the first context was signed out too.
 *
 * The shared traveler ends with the ORIGINAL password, and testdata/traveler/created-traveler.json is written
 * with the new password right after the change and the original again after the revert (same pattern as SET-001).
 */
test('AUTH-007 | Changing the password signs out the traveler in a second browser', { tag: ['@traveler', '@auth', '@authed-new'] }, async ({
  page, session, traveler, loginPage, profileMenu, settingsPage,
}) => {
  test.setTimeout(240_000);

  const authData = await readAuthData();
  const originalPassword = traveler.password;
  const newPassword = originalPassword === authData.travelerNewPassword ? authData.signupPassword : authData.travelerNewPassword;
  test.info().annotations.push({ type: 'Traveler email', description: traveler.email });

  // Second browser context, independent of the first (its own login and token).
  const browser = page.context().browser();
  if (!browser) {
    throw new Error('No browser to open a second context in.');
  }
  const contextB = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const pageB = await contextB.newPage();
  await autoCloseNewsletterPopup(pageB);

  let passwordChanged = false;
  try {
    // Step 1: Sign in in context A (saved session) and in context B (fresh login through the form).
    await step('Sign in in both browsers', async () => {
      await session.signIn(traveler);
      await expect(profileMenu.profileImage).toBeVisible({ timeout: 60_000 });

      const loginB = new LoginPage(pageB);
      await loginB.open();
      await loginB.login(traveler.email, traveler.password);
      await expect(new ProfileMenu(pageB).profileImage).toBeVisible({ timeout: 60_000 });
    });

    // Step 2: Browser A changes the password (same steps as SET-001).
    await step('Change the password in browser A', async () => {
      await profileMenu.openSettings();
      await settingsPage.open();
      await settingsPage.changePassword(originalPassword, newPassword);
      passwordChanged = true;
      // Keep the saved account in step with the site right away (SET-001 does the same).
      await saveCreatedTraveler({ ...traveler, password: newPassword });
      await forgetSession(traveler.email);
    });

    // Step 3: Browser B is signed out after a reload.
    await step('Browser B is signed out', async () => {
      await pageB.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      await pageB.reload({ waitUntil: 'domcontentloaded' });
      const signedOut = pageB
        .getByRole('banner').getByRole('link', { name: /^(Login|Sign in \/ Sign up)$/ })
        .or(pageB.getByPlaceholder('Please enter your password'))
        .first();
      await expect(signedOut, 'Browser B should be signed out after the password change').toBeVisible({ timeout: 45_000 });
      await expect(new ProfileMenu(pageB).profileImage).toBeHidden();
    });
  } finally {
    // Step 4: Change the password back, whatever happened above.
    await step('Change the password back to the original', async () => {
      if (!passwordChanged) {
        return;
      }
      // Browser A may have been signed out too; sign in with the new password through the form if so.
      if (!(await profileMenu.profileImage.isVisible().catch(() => false))) {
        await loginPage.open();
        await loginPage.login(traveler.email, newPassword);
        await expect(profileMenu.profileImage).toBeVisible({ timeout: 60_000 });
      }
      await profileMenu.openSettings();
      await settingsPage.open();
      await settingsPage.changePassword(newPassword, originalPassword);
      // Only now does the site hold the original password again; created-traveler.json says so too.
      await saveCreatedTraveler({ ...traveler, password: originalPassword });
    });
    await forgetSession(traveler.email);
    await contextB.close();
  }
});
