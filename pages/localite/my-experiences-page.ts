import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { env } from '@config/env';
import { autoCloseNewsletterPopup } from '../components/newsletter-popup';
import { FindTouristGuidePage } from './find-tourist-guide-page';

/**
 * Page Object for the localite's My Experiences list (/dashboard/my-experiences).
 * Selectors from imerzn-FrontEnd origin/main: myExperiencesPage/MyExperiencesPage.jsx
 * (data-testid my-exp-row / my-exp-status / my-exp-active-toggle, role="switch" with
 * aria-label "Active: <title>"; GENERAL rows and drafts get no switch).
 */
export class MyExperiencesPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/dashboard/my-experiences');
    await expect(this.page.getByTestId('my-exp-row').first()).toBeVisible({ timeout: 30_000 });
  }

  /** The list row whose title is exactly the given title. */
  row(title: string): Locator {
    return this.page.getByTestId('my-exp-row').filter({
      has: this.page.getByText(title, { exact: true }),
    }).first();
  }

  /** Active/Pause switch of a row. */
  activeSwitch(title: string): Locator {
    return this.row(title).getByRole('switch', { name: `Active: ${title}` });
  }

  /** Status badge of a row: "Live" or "Paused" (or "Draft"). */
  status(title: string): Locator {
    return this.row(title).getByTestId('my-exp-status');
  }

  /** The row's Edit link (opens /edit-experience/<id>). */
  editLink(title: string): Locator {
    return this.row(title).getByRole('link', { name: 'Edit', exact: true });
  }

  /** True when the switch says the experience is active. */
  async isActive(title: string): Promise<boolean> {
    return (await this.activeSwitch(title).getAttribute('aria-checked')) === 'true';
  }

  /** Set the switch to the wanted state (no-op if it is already there) and wait for the badge. */
  async setActive(title: string, active: boolean): Promise<void> {
    if ((await this.isActive(title)) !== active) {
      await this.activeSwitch(title).click();
    }
    await expect(this.activeSwitch(title)).toHaveAttribute('aria-checked', String(active), { timeout: 20_000 });
    await expect(this.activeSwitch(title)).toBeEnabled({ timeout: 20_000 });
    await expect(this.status(title)).toHaveText(active ? 'Live' : 'Paused');
  }
}

/**
 * Whether a signed-out visitor finds the experience by searching its title on /find-tourist-guide.
 * Uses a fresh browser context (no login), so it cannot see owner-only data.
 */
export async function isListedPublicly(browser: Browser, title: string): Promise<boolean> {
  const context = await browser.newContext({ baseURL: env.baseURL });
  try {
    const page = await context.newPage();
    await autoCloseNewsletterPopup(page);
    await page.goto('/find-tourist-guide');
    const finder = new FindTouristGuidePage(page);
    await finder.searchInput.fill(title);
    await finder.searchButton.click();
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(1_500);
    return (await page.getByText(title, { exact: true }).count()) > 0;
  } finally {
    await context.close();
  }
}
