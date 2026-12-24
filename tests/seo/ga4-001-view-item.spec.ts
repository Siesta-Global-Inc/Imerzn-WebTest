import { expect, test } from '@playwright/test';
import { captureDataLayer, readDataLayer } from '@helpers/datalayer';
import { step } from '@helpers/step';

/*
 * GA4-001: opening an experience pushes one GA4 `view_item` event with the item and its price.
 * Source: FE experienceDetailsPage/ExperienceDetailsPage.js (P0-3, once per catalog id, not for draft previews)
 * and analytics/track.js (a `{ ecommerce: null }` push first, then { event, ecommerce }).
 * Runs on prod, read-only: it opens the first public experience and reads window.dataLayer. Nothing is clicked.
 * Dev is not used: its test experience pushes `experience_view` but no `view_item` (seen 2026-12-24).
 */
test('GA4-001 | An experience page pushes exactly one view_item event with item id, name, price and currency', { tag: ['@seo-prod', '@analytics'] }, async ({
  page,
}) => {
  await captureDataLayer(page);

  await step('Open the first public experience from the listing', async () => {
    await page.goto('/find-tourist-guide', { waitUntil: 'domcontentloaded' });
    const first = page.locator('a[href*="/find-tourist-guide/details/"]').first();
    await expect(first).toBeVisible({ timeout: 30_000 });
    const href = await first.getAttribute('href');
    await page.goto(href!, { waitUntil: 'domcontentloaded' });
  });

  await step('A view_item event arrives', async () => {
    await expect.poll(async () => (await readDataLayer(page, 'view_item')).length, { timeout: 30_000 }).toBeGreaterThan(0);
  });

  await step('It is the only one, even after the page settles', async () => {
    await page.waitForTimeout(3_000);
    expect(await readDataLayer(page, 'view_item'), 'one view_item per catalog id').toHaveLength(1);
  });

  await step('It carries the item and a clean ecommerce reset before it', async () => {
    const all = await readDataLayer(page);
    const index = all.findIndex((entry) => entry.event === 'view_item');
    expect(all[index - 1]?.ecommerce, 'ecommerce is cleared just before the event').toBeNull();

    const { ecommerce } = all[index];
    expect(ecommerce?.currency).toMatch(/^[A-Z]{3}$/);
    expect(ecommerce?.value, 'value is a number').toEqual(expect.any(Number));
    const item = ecommerce?.items?.[0];
    expect(ecommerce?.items, 'exactly one item').toHaveLength(1);
    expect(item?.item_id, 'item_id').toMatch(/\S/);
    expect(item?.item_name, 'item_name').toMatch(/\S/);
    expect(item?.price, 'price is a number, 0 or more').toBeGreaterThanOrEqual(0);
    expect(item?.item_brand).toBe('Imerzn');
    expect(item?.quantity).toBe(1);
    // The reported value matches the item price.
    expect(ecommerce?.value).toBeCloseTo(item!.price!, 2);
  });
});
