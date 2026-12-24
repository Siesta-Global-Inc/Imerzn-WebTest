import type { Locator, Page } from '@playwright/test';

/** The site header (banner) a guest sees on public pages. */
export class SiteHeader {
  constructor(private readonly page: Page) {}

  /** The single guest link "Sign in / Sign up"; it opens /login. */
  get signInUpLink(): Locator {
    return this.page.getByRole('banner').getByRole('link', { name: 'Sign in / Sign up', exact: true });
  }

  /** The old "Sign Up" hover menu and the old "Login" link; both were replaced by signInUpLink. */
  get legacyAuthEntries(): Locator {
    return this.page
      .getByRole('banner')
      .getByText('Sign Up', { exact: true })
      .or(this.page.getByRole('banner').getByRole('link', { name: 'Login', exact: true }));
  }

  /** Open the home page and wait for the header to render. */
  async openHome(): Promise<void> {
    // The home page's "load" event can hang on third-party scripts, so wait for DOM only.
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
  }
}
