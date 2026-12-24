import { expect, type Locator, type Page } from '@playwright/test';
import { adminBaseUrl } from './admin-login-page';

/**
 * Admin portal pages for the posts list, Partner Applications and Booking History.
 * Selectors from imerzn-AdminPortal origin/main: pages/users-post/UserPostsRow.js (MUI Switch,
 * aria-label "Pause <title>" / "Activate <title>"), pages/partner-applications/index.js,
 * pages/booking-history/{index.js,ResendEmailsMenu.js}.
 */
export class AdminPostsListPage {
  constructor(private readonly page: Page) {}

  get searchInput(): Locator {
    return this.page.getByPlaceholder('Search title or Localite...');
  }

  async open(): Promise<void> {
    await this.page.goto(`${adminBaseUrl}/dashboard/user-posts`);
    await expect(this.searchInput).toBeVisible({ timeout: 30_000 });
  }

  row(title: string): Locator {
    return this.page.getByRole('row').filter({ hasText: title }).first();
  }

  /** The row's switch input: label starts with "Pause" while active, "Activate" while paused. */
  rowSwitch(title: string): Locator {
    return this.row(title).locator('input[aria-label^="Pause "], input[aria-label^="Activate "]');
  }

  async search(title: string): Promise<void> {
    await this.searchInput.fill(title);
    await expect(this.row(title)).toBeVisible({ timeout: 30_000 });
  }

  async setActive(title: string, active: boolean): Promise<void> {
    const sw = this.rowSwitch(title);
    if ((await sw.isChecked()) !== active) {
      await sw.click();
    }
    await expect(sw).toBeChecked({ checked: active, timeout: 20_000 });
    await expect(sw).toBeEnabled({ timeout: 20_000 });
  }
}

export class AdminPartnerApplicationsPage {
  constructor(private readonly page: Page) {}

  get navLink(): Locator {
    return this.page.getByRole('link', { name: 'Partner Applications', exact: true });
  }

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Partner applications' });
  }

  get applicationsTab(): Locator {
    return this.page.getByRole('tab', { name: 'Applications', exact: true });
  }

  get activityTab(): Locator {
    return this.page.getByRole('tab', { name: 'Activity log', exact: true });
  }

  get activityHeading(): Locator {
    return this.page.getByRole('heading', { name: 'Partner activity log' });
  }

  async open(): Promise<void> {
    await this.page.goto(`${adminBaseUrl}/dashboard/partner-applications`);
  }
}

export class AdminBookingHistoryPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto(`${adminBaseUrl}/dashboard/booking-history`);
    await expect(this.page.getByPlaceholder('Search name or destination...')).toBeVisible({ timeout: 30_000 });
  }

  get sourceNative(): Locator {
    return this.page.getByText('Native', { exact: true });
  }

  get filtersBar(): Locator {
    return this.page.getByTestId('active-filters-bar');
  }

  get clearAll(): Locator {
    return this.page.getByTestId('clear-all-filters');
  }

  /** "Booking Id" column header (a sort label). */
  get bookingIdSort(): Locator {
    return this.page.getByRole('columnheader', { name: /Booking Id/ }).first();
  }

  /** Open the first booking's detail page (the eye icon in its row). */
  async openFirstBooking(): Promise<void> {
    // UNVERIFIED: the eye icon is an IconButton rendered as a <label> in the last cell of each row.
    await this.page.locator('tbody tr td:last-child label').first().click();
    await expect(this.page).toHaveURL(/\/dashboard\/booking-history\/\d+/);
  }
}
