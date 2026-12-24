import { expect, type Locator, type Page } from '@playwright/test';

/** Platform Fee / Sales Tax rows in the localite's transaction View dialog. */
export interface FeeRows {
  /** True when the API itemised Tax and Fees (separate rows); false for the combined "Sales Tax + Platform Fee" row. */
  itemised: boolean;
  platformFee?: number;
  platformFeeLabel?: string;
  salesTax?: number;
  salesTaxLabel?: string;
  combined?: number;
  subTotal: number;
  total: number;
}

const money = (text: string): number => Number(text.replace(/[^0-9.]/g, ''));

/**
 * Reads the fee rows of the localite's transaction View dialog.
 * Selectors from imerzn-FrontEnd origin/main (commit f648e31b):
 *   src/dashboard/sections/home/components/pages/transactionPage/sections/modals/ViewDetails.js
 *   data-testid="txn-platform-fee-row" / "txn-sales-tax-row", labels "Platform Fee (2%)" and "Sales Tax (6.7%)",
 *   fallback row "Sales Tax + Platform Fee". Sub Total and Total rows have no test id: read from the text (UNVERIFIED layout).
 */
export class LocaliteTransactionFeeRows {
  constructor(private readonly page: Page) {}

  get dialog(): Locator {
    return this.page.getByRole('dialog').filter({ hasText: 'Localite Earnings' });
  }

  get platformFeeRow(): Locator {
    return this.dialog.getByTestId('txn-platform-fee-row');
  }

  get salesTaxRow(): Locator {
    return this.dialog.getByTestId('txn-sales-tax-row');
  }

  async read(): Promise<FeeRows> {
    await expect(this.dialog).toBeVisible();
    const text = (await this.dialog.innerText()).replace(/\s+/g, ' ');
    const find = (pattern: RegExp, label: string): number => {
      const match = text.match(pattern);
      if (!match) {
        throw new Error(`Could not find "${label}" in the View dialog: ${text.slice(0, 500)}`);
      }
      return money(match[1]);
    };
    const subTotal = find(/Sub Total \$([\d,.]+)/, 'Sub Total');
    const total = find(/(?<!Sub )Total \$([\d,.]+)/, 'Total');

    if ((await this.platformFeeRow.count()) > 0 && (await this.salesTaxRow.count()) > 0) {
      const feeText = (await this.platformFeeRow.innerText()).replace(/\s+/g, ' ');
      const taxText = (await this.salesTaxRow.innerText()).replace(/\s+/g, ' ');
      return {
        itemised: true,
        platformFeeLabel: feeText.replace(/\s*\$[\d,.]+$/, ''),
        platformFee: money(feeText.slice(feeText.lastIndexOf('$'))),
        salesTaxLabel: taxText.replace(/\s*\$[\d,.]+$/, ''),
        salesTax: money(taxText.slice(taxText.lastIndexOf('$'))),
        subTotal,
        total,
      };
    }
    return { itemised: false, combined: find(/Sales Tax \+ Platform Fee \$([\d,.]+)/, 'Sales Tax + Platform Fee'), subTotal, total };
  }

  async close(): Promise<void> {
    await this.dialog.locator('button.btn-close').click();
    await expect(this.dialog).toBeHidden();
  }
}
