import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('AUTH-005 | Social sign-up buttons ask for the Terms checkbox first', { tag: ['@public', '@auth', '@signup-form'] }, async ({
  page, signupPage,
}) => {
  // Pre-setup: nothing is submitted. A social button clicked without consent must stop at a message.
  await step('Open signup, Traveler tab', async () => {
    await signupPage.open();
    await page.getByRole('tab', { name: 'Traveler', exact: true }).click();
  });

  const consent = page.getByRole('checkbox', { name: /Agree to the Terms of Service/ });
  const consentToast = page.getByText(/Tick the Terms & Conditions box above to continue with Facebook/);

  await step('Terms checkbox starts unticked', async () => {
    await expect(consent).not.toBeChecked();
  });

  // Step: clicking Facebook unticked must not start a login; it shows the reminder instead.
  await step('Facebook click without consent shows the reminder', async () => {
    await page.getByRole('button', { name: /Continue with Facebook/ }).click();
    await expect(consentToast.first()).toBeVisible();
    await expect(consent).not.toBeChecked();
    await expect(page).toHaveURL(/\/signup/);
  });
});
