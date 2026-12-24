import { expect, type Locator, type Page } from '@playwright/test';
import { ExperiencesMultiSelect } from '../components/experiences-multi-select';

/** Data required to complete the traveler signup form. */
export interface SignupFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  /** Optional "Referral Code (optional)" value; left empty when not set. */
  referralCode?: string;
  /** "How did you hear about us?" option; defaults to "Google search". */
  signupSource?: string;
}

/** Possible states of the signup page. */
export type SignupPageAvailability = 'ready' | 'maintenance' | 'unavailable';

/**
 * Page Object for the traveler signup flow.
 * Contains signup locators and browser interactions.
 */
export class SignupPage {
  constructor(private readonly page: Page) {}

  /** Maintenance message displayed when the application is unavailable. */
  get maintenanceMessage(): Locator {
    return this.page.getByText(/we'll be right back|be right back/i);
  }

  /** Button displayed on the maintenance screen. */
  get tryAgainButton(): Locator {
    return this.page.getByRole('button', { name: /try again now/i });
  }

  /** Message displayed after signup reaches phone verification. */
  get verificationMessage(): Locator {
    return this.page.getByText(/verify\s+number/i);
  }

  /** Phone input used to verify that the entered number is normalized. */
  get normalizedPhoneInput(): Locator {
    return this.page.locator('input[name="phone"]');
  }

  /** OTP input boxes displayed during phone verification. */
  get otpInputs(): Locator {
    return this.page.locator(
      'input[aria-label^="Please enter OTP character"]',
    );
  }

  /** Verify button for phone-number verification. */
  get verifyButton(): Locator {
    return this.page.getByRole('button', {
      name: 'Verify',
      exact: true,
    });
  }

  /** Profile-picture upload input. */
  get profilePictureInput(): Locator {
    return this.page.locator('#profile-pic');
  }

  /** Submit button for profile creation. */
  get profileSubmitButton(): Locator {
    return this.page.getByRole('button', {
      name: 'Submit',
      exact: true,
    });
  }

  /** Form fields used to determine whether the signup form has loaded. */
  private get formFields(): Locator[] {
    return [
      this.page.getByPlaceholder('Enter name'),
      this.page.getByPlaceholder('Enter last name'),
      this.page.getByPlaceholder('you@company.com'),
      this.page.getByPlaceholder('Enter contact number'),
      this.page.locator('input[name="password"]'),
      this.page.locator('input[name="cpassword"]'),
    ];
  }

  /** Open the signup page. */
  async open(): Promise<void> {
    await this.page.goto('/signup', {
      waitUntil: 'domcontentloaded',
    });
  }

  /** Check whether signup is ready, unavailable, or under maintenance. */
  async availability(): Promise<SignupPageAvailability> {
    const maintenanceVisible = await Promise.all([
      this.maintenanceMessage.isVisible().catch(() => false),
      this.tryAgainButton.isVisible().catch(() => false),
    ]);

    if (maintenanceVisible.some(Boolean)) {
      return 'maintenance';
    }

    const formVisible = await Promise.all(
      this.formFields.map((field) => field.isVisible().catch(() => false)),
    );

    return formVisible.some(Boolean) ? 'ready' : 'unavailable';
  }

  /**
   * Open signup and select Traveler.
   * Return the final form status so the test can decide whether to continue.
   */
  async openTravelerSignup(): Promise<SignupPageAvailability> {
    await this.open();

    const initialAvailability = await this.availability();

    if (initialAvailability !== 'ready') {
      return initialAvailability;
    }

    // Traveler / Localite are tabs on /signup (links before 2026-12-21); Localite is the default.
    await this.page
      .getByRole('tab', { name: 'Traveler', exact: true })
      .click();

    return this.availability();
  }

  /** The single guest header link "Sign in / Sign up"; it opens /login. */
  get headerSignInUpLink(): Locator {
    return this.page.getByRole('banner').getByRole('link', { name: 'Sign in / Sign up', exact: true });
  }

  /** Subtitle confirming the Localite signup form is selected. */
  get localiteSignupSubtitle(): Locator {
    return this.page.getByText('Sign up to be a localite.', { exact: true });
  }

  /** Open the home page (guest header check), then /signup, and choose the Localite tab. */
  async openLocaliteSignupFromHome(): Promise<void> {
    // The home page's "load" event can hang on third-party scripts, so wait for DOM only.
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(this.headerSignInUpLink).toBeVisible();
    // The header link goes to /login, and its "Sign up" link then opens a traveler-only form
    // without the Traveler/Localite tabs. A fresh /signup shows the tabs, so open it directly.
    await this.page.goto('/signup', { waitUntil: 'domcontentloaded' });
    await this.page.getByRole('tab', { name: 'Localite', exact: true }).click();

    await expect(this.localiteSignupSubtitle).toBeVisible();
  }

  /** Fill in the signup form (Traveler or Localite) with the supplied test data. */
  async fillForm(data: SignupFormData): Promise<void> {
    await this.page.getByPlaceholder('Enter name').fill(data.firstName);
    // Localite form reuses the "Enter last name" placeholder for Business Name, so target by name.
    await this.page.locator('input[name="last_name"]').fill(data.lastName);
    await this.page.getByPlaceholder('you@company.com').fill(data.email);

    // Enter the phone number character by character for the phone input widget.
    const contactNumber = this.page.getByPlaceholder('Enter contact number');
    await contactNumber.click();
    await contactNumber.fill('');
    await contactNumber.pressSequentially(data.phone, { delay: 50 });

    // Fill and confirm the password.
    await this.page.locator('input[name="password"]').fill(data.password);
    await this.page.locator('input[name="cpassword"]').fill(data.password);

    if (data.referralCode) {
      await this.page.locator('input[name="referral_code"]').fill(data.referralCode);
    }

    // Select the signup referral source.
    await this.page
      .getByLabel(/how did you hear about us/i)
      .selectOption({ label: data.signupSource ?? 'Google search' });
  }

  /** Accept the required consent and submit the signup form. */
  async submit(): Promise<void> {
    // The real checkbox is visually hidden, so click its wrapping label.
    const consentCheckbox = this.page.locator('input[name="terms_condition"]');
    if (!(await consentCheckbox.isChecked())) {
      await this.page.locator('label').filter({ has: consentCheckbox }).click();
    }
    await expect(consentCheckbox).toBeChecked();

    await this.page.getByRole('button', { name: /^sign up( with email)?$/i }).click();
  }

  /** Enter the OTP code and verify the phone number. */
  async verifyOTPNumber(otp: string): Promise<void> {
    if (!/^\d{6}$/.test(otp)) {
      throw new Error('OTP must contain exactly 6 digits.');
    }

    await expect(this.otpInputs).toHaveCount(6);

    for (const [index, digit] of [...otp].entries()) {
      await this.otpInputs.nth(index).fill(digit);
    }

    await this.verifyButton.click();
  }

  /** Upload a profile picture. */
  async uploadProfilePicture(imagePath: string): Promise<void> {
    await this.profilePictureInput.setInputFiles(imagePath);
  }
 
/** Save button in the Crop Profile Picture dialog. */
get saveCroppedPictureButton(): Locator {
  return this.page.getByRole('button', {
    name: 'Save',
    exact: true,
  });
}

  /** Crop Profile Picture dialog shown after choosing an image. */
  get cropDialog(): Locator {
    return this.page.getByRole('dialog').filter({ hasText: 'Crop Profile Picture' });
  }

  /**
   * Save the cropped profile picture and wait for the Crop dialog to close.
   * A click while the image is still loading can be ignored, so retry until it closes.
   */
  async saveCroppedProfilePicture(): Promise<void> {
    await expect(this.cropDialog).toBeVisible();
    await expect(async () => {
      if (await this.cropDialog.isVisible()) {
        await this.cropDialog.getByRole('button', { name: 'Save', exact: true }).click({ timeout: 5_000 });
      }
      await expect(this.cropDialog).toBeHidden({ timeout: 5_000 });
    }).toPass({ timeout: 30_000 });
  }

  /**
   * The Create Your Profile form now needs a Bio and a Zipcode (CI 2026-12-24 showed "Bio is required"
   * and "Zipcode is required" and the form stayed open). Each is filled only when it is shown and empty,
   * so an older form without them still works. State and City are never changed.
   */
  async fillRequiredProfileFields(data: { bio: string; zipcode: string; experiences: string[] }): Promise<void> {
    const bio = this.page.getByPlaceholder('Enter your bio');
    const zipcode = this.page.getByRole('spinbutton', { name: 'Enter your zipcode' });
    await bio.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
    if ((await bio.isVisible()) && !(await bio.inputValue())) {
      await bio.fill(data.bio);
    }
    if ((await zipcode.isVisible()) && !(await zipcode.inputValue())) {
      await zipcode.fill(data.zipcode);
      await expect(zipcode).toHaveValue(data.zipcode);
    }
    // "Experiences I host" is also required now ("Activity is required"), even for a traveler.
    const experiences = new ExperiencesMultiSelect(this.page);
    if ((await experiences.searchBox.isVisible()) && (await experiences.chips.count()) === 0) {
      await experiences.select(data.experiences);
    }
  }

  /** Submit the completed profile. */
  async submitProfile(): Promise<void> {
    // State/City load a few seconds after the form. Submitting before that fails the page's own
    // check ("State is required") and the form stays open, so retry until the form is accepted.
    // State and City are never changed.
    await expect(async () => {
      if (await this.profileSubmitButton.isVisible()) {
        await this.profileSubmitButton.click();
      }
      await expect(this.profileSubmitButton).toBeHidden({ timeout: 5_000 });
    }).toPass({ timeout: 45_000 });
  }
}