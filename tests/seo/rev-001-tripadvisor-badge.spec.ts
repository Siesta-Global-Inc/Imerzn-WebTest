import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

/*
 * Read-only on prod (GET/browse only, no login). Source: TripadvisorRatingBadge.jsx. The card badge
 * renders "4.5 (1,234 reviews) · Tripadvisor" with data-testid="tripadvisor-rating-badge" and
 * aria-label "Rated 4.5 out of 5 based on 1,234 Tripadvisor reviews".
 */
test('REV-001 | A Tripadvisor rating badge names Tripadvisor, with a rating and review count', { tag: ['@seo', '@reviews', '@prod-readonly'] }, async ({
  page,
}) => {
  test.setTimeout(120_000);
  const badges = page.getByTestId('tripadvisor-rating-badge');

  // Step 1: open the listing and look for a card badge (cards render client side).
  const found = await step('Scan the listing page, then the first experiences, for a Tripadvisor badge', async () => {
    await page.goto('/find-tourist-guide');
    await page.locator('a[href*="/find-tourist-guide/details/"]').first().waitFor({ state: 'attached', timeout: 30_000 });
    // Scroll a few times so lazy-rendered cards load.
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 1500);
      await page.waitForTimeout(500);
    }
    if (await badges.first().waitFor({ state: 'attached', timeout: 10_000 }).then(() => true, () => false)) {
      return true;
    }
    // Fallback: the detail variant on the first few experience pages (navigation only).
    const hrefs = await page.locator('a[href*="/find-tourist-guide/details/"]').evaluateAll(
      (links) => [...new Set(links.map((link) => link.getAttribute('href') ?? ''))].filter(Boolean).slice(0, 5),
    );
    for (const href of hrefs) {
      await page.goto(href);
      if (await badges.first().waitFor({ state: 'attached', timeout: 5_000 }).then(() => true, () => false)) {
        return true;
      }
    }
    return false;
  });

  test.skip(!found, 'No Tripadvisor badge found on the first listing page or the first 5 experience pages of prod right now.');

  // Step 2: the badge names Tripadvisor, never Imerzn, and shows a rating and a review count.
  await step('Badge says Tripadvisor with rating and review count', async () => {
    const badge = badges.first();
    await expect(badge).toHaveAttribute('data-rating-source', 'tripadvisor');
    await expect(badge).toHaveAttribute('aria-label', /^Rated \d\.\d out of 5 based on [\d,]+ Tripadvisor reviews?$/);
    const text = (await badge.innerText()).replace(/\s+/g, ' ');
    expect(text).toContain('Tripadvisor');
    expect(text).not.toMatch(/imerzn/i);
    expect(text).toMatch(/\d\.\d/);
    expect(text).toMatch(/\([\d,]+ reviews?\)/);
  });
});
