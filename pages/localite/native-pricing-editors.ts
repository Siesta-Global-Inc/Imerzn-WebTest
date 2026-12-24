import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Day-price and group-price editors inside the host Edit Experience form (/edit-experience/<id>).
 * Selectors from imerzn-FrontEnd origin/main: components/main/priceRules/PriceRulesEditor.js and
 * components/main/groupPricing/GroupPricingEditor.js (both use data-testid / aria-labels).
 */
export class PriceRulesEditor {
  constructor(private readonly page: Page) {}

  get priceField(): Locator {
    return this.page.locator('input[name="price"]');
  }

  /** "Different prices by day (optional)" checkbox; absent while flag native_price_rules_enabled is OFF. */
  get toggle(): Locator {
    return this.page.getByTestId('price-rules-toggle');
  }

  get offText(): Locator {
    return this.page.getByText('Off: the same price applies every day.');
  }

  get baseInput(): Locator {
    return this.page.getByTestId('price-rules-base');
  }

  dayInput(key: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'): Locator {
    return this.page.getByTestId(`price-rules-day-${key}`);
  }

  get error(): Locator {
    return this.page.getByTestId('price-rules-error');
  }

  async applyWeekdays(price: string): Promise<void> {
    await this.page.getByTestId('price-rules-weekday-all').fill(price);
    await this.page.getByTestId('price-rules-apply-weekdays').click();
  }

  async applyWeekends(price: string): Promise<void> {
    await this.page.getByTestId('price-rules-weekend-all').fill(price);
    await this.page.getByTestId('price-rules-apply-weekends').click();
  }

  /** Add a special date row and fill it (date as YYYY-MM-DD). */
  async addSpecialDate(isoDate: string, price: string, index = 0): Promise<void> {
    await this.page.getByTestId('price-rules-add-override').click();
    await this.page.getByLabel(`Special date ${index + 1}`, { exact: true }).fill(isoDate);
    await this.page.getByTestId(`price-rules-override-price-${index}`).fill(price);
  }
}

export class GroupPricingEditor {
  constructor(private readonly page: Page) {}

  get root(): Locator {
    return this.page.getByTestId('group-pricing-editor');
  }

  get perPerson(): Locator {
    return this.root.getByRole('radio', { name: 'Per person' });
  }

  get perGroup(): Locator {
    return this.root.getByRole('radio', { name: 'Per group' });
  }

  get bandsTable(): Locator {
    return this.page.getByTestId('group-bands-table');
  }

  /** Red hint shown for a stored group post switched to per person, until a new price is typed. */
  get perPersonHint(): Locator {
    return this.page.getByTestId('per-person-price-hint');
  }

  get priceField(): Locator {
    return this.page.locator('input[name="price"]');
  }

  /** Pick a radio; a confirm() about losing entered pricing is accepted when it appears. */
  async pick(radio: Locator): Promise<string[]> {
    const dialogs: string[] = [];
    const onDialog = (dialog: { message(): string; accept(): Promise<void> }): void => {
      dialogs.push(dialog.message());
      void dialog.accept();
    };
    this.page.on('dialog', onDialog);
    try {
      await radio.check();
      await expect(radio).toBeChecked();
    } finally {
      this.page.off('dialog', onDialog);
    }
    return dialogs;
  }
}
