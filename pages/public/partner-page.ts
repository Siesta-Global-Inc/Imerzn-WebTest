import type { Locator, Page } from '@playwright/test';

/** Public /partner page and its "Apply to partner with Imerzn" form. */
export class PartnerPage {
  constructor(private readonly page: Page) {}

  /** The page renders a second <main class="partner-page"> inside the site's own <main>. */
  private get content(): Locator {
    return this.page.locator('main.partner-page');
  }

  get heading(): Locator {
    return this.content.getByRole('heading', { level: 1 });
  }

  get applyLink(): Locator {
    return this.page.getByRole('link', { name: 'Apply as a partner' }).first();
  }

  get applyHeading(): Locator {
    return this.content.getByRole('heading', { name: 'Apply to partner with Imerzn' });
  }

  get partnerTypeSelect(): Locator {
    return this.content.getByRole('combobox', { name: 'I am a' });
  }

  get emailInput(): Locator {
    return this.content.getByRole('textbox', { name: 'Email', exact: true });
  }

  get businessNameInput(): Locator {
    return this.content.getByRole('textbox', { name: 'Business name' });
  }

  /** The form's submit button (the last button on the page content). */
  get submitButton(): Locator {
    return this.content.getByRole('button', { name: /submit|apply|send/i }).last();
  }

  async open(): Promise<void> {
    await this.page.goto('/partner', { waitUntil: 'domcontentloaded' });
  }
}
