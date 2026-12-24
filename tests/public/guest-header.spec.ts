import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('AUTH-004 | Guest header shows one "Sign in / Sign up" link that opens login', { tag: ['@public', '@auth'] }, async ({
  page, siteHeader, loginPage,
}) => {
  // Step 1: Open the home page as a signed-out guest.
  await step('Open home as a guest', async () => {
    await siteHeader.openHome();
    await expect(siteHeader.signInUpLink).toBeVisible({ timeout: 30_000 });
  });

  // Step 2: The old separate "Sign Up" menu and "Login" link are gone.
  await step('No separate Sign Up menu or Login link', async () => {
    await expect(siteHeader.legacyAuthEntries).toHaveCount(0);
  });

  // Step 3: The link opens the login form.
  await step('The link opens the login form', async () => {
    await siteHeader.signInUpLink.click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByPlaceholder('Please enter your password')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible();
  });

  // Step 4: The login page links on to signup.
  await step('The login page links to signup', async () => {
    await page.getByRole('main').getByRole('link', { name: 'Sign up', exact: true }).click();
    await expect(page).toHaveURL(/\/signup/);
  });
  void loginPage;
});
