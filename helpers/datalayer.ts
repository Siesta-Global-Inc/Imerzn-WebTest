import type { Page } from '@playwright/test';

/** One entry pushed to window.dataLayer (GA4 ecommerce events carry an `ecommerce` object). */
export interface DataLayerEvent {
  event?: string;
  ecommerce?: {
    transaction_id?: string;
    currency?: string;
    value?: number;
    tax?: number;
    coupon?: string;
    items?: Array<{ item_id?: string; item_name?: string; price?: number; item_brand?: string; item_category?: string; quantity?: number }>;
  } | null;
  [key: string]: unknown;
}

/**
 * Record everything the page pushes to window.dataLayer, from the first script on every page.
 * The record is also kept in sessionStorage so it survives a full page load (for example the redirect
 * after a payment). Call it before the first page.goto of the test.
 */
export async function captureDataLayer(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const KEY = '__imzDataLayerLog';
    const log: unknown[] = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    const record = (entry: unknown): void => {
      try {
        log.push(JSON.parse(JSON.stringify(entry)));
        sessionStorage.setItem(KEY, JSON.stringify(log));
      } catch { /* a value that cannot be copied is not worth failing the page for */ }
    };
    let layer: unknown[] | undefined;
    Object.defineProperty(window, 'dataLayer', {
      configurable: true,
      get: () => layer,
      set: (value: unknown[]) => {
        layer = value;
        if (!Array.isArray(value) || (value as unknown as { __imzHooked?: boolean }).__imzHooked) return;
        (value as unknown as { __imzHooked?: boolean }).__imzHooked = true;
        const originalPush = value.push.bind(value);
        value.push = (...entries: unknown[]) => {
          entries.forEach(record);
          return originalPush(...entries);
        };
        value.slice().forEach(record);
      },
    });
  });
}

/** Everything recorded so far on the current page's session, optionally only one event name. */
export async function readDataLayer(page: Page, eventName?: string): Promise<DataLayerEvent[]> {
  const all = await page.evaluate<DataLayerEvent[]>(() => JSON.parse(sessionStorage.getItem('__imzDataLayerLog') ?? '[]'));
  return eventName ? all.filter((entry) => entry.event === eventName) : all;
}
