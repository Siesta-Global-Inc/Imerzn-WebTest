import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The inline availability calendar on an experience details page (flag inline_availability_calendar_enabled).
 * Selectors from imerzn-FrontEnd origin/main:
 *   src/components/main/experienceDetailsPage/sections/youDoSection/availabilityCalendar/AvailabilityCalendar.js
 *   (data-testid="availability-calendar", button[data-iso], data-on-request, role="alert" error state)
 *   .../calendarStrings.js (English text "We couldn't load dates just now." and "Try again")
 */
export class InlineAvailabilityCalendar {
  constructor(private readonly page: Page) {}

  get root(): Locator {
    return this.page.getByTestId('availability-calendar');
  }

  /** Error state shown when the month request fails. */
  get errorAlert(): Locator {
    return this.root.getByRole('alert').filter({ hasText: /couldn.t load dates/i });
  }

  get tryAgainButton(): Locator {
    return this.errorAlert.getByRole('button', { name: 'Try again' });
  }

  /** The month grid, shown only when the month loaded. */
  get grid(): Locator {
    return this.root.getByRole('grid');
  }

  /** Open dates of the shown month that carry a per-person price, e.g. aria-label "..., available, from $90.00 per person". */
  get pricedDayButtons(): Locator {
    return this.root.locator('button[data-iso]:not([disabled])').filter({ hasText: /\$/ });
  }

  /** Grey "price on request" days. */
  get onRequestDayButtons(): Locator {
    return this.root.locator('button[data-iso][data-on-request="true"]');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.root).toBeVisible({ timeout: 30_000 });
    await expect(this.grid).toBeVisible({ timeout: 30_000 });
  }

  /** The ISO date (YYYY-MM-DD) and the per-person price read from the aria-label of the first priced open day. */
  async firstPricedDay(): Promise<{ iso: string; pricePerPerson: number } | undefined> {
    const button = this.pricedDayButtons.first();
    if (!(await button.isVisible().catch(() => false))) {
      return undefined;
    }
    const iso = await button.getAttribute('data-iso');
    const label = (await button.getAttribute('aria-label')) ?? '';
    // UNVERIFIED: English wording "from $90.00 per person" (a11y_price_from_pp). A per-group or
    // party-total label does not match, and the caller then skips.
    const match = label.match(/from \$([\d,]+(?:\.\d+)?) per person/i);
    if (!iso || !match) {
      return undefined;
    }
    return { iso, pricePerPerson: Number(match[1].replace(/,/g, '')) };
  }
}
