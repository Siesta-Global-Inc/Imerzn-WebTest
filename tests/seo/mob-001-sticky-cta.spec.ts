import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('MOB-001 | Mobile experience page shows a sticky Check Availability bar, hidden on desktop', { tag: ['@seo', '@mobile', '@prod-readonly'] }, async ({
  page,
}) => {
  // Step 1: open the listing and take the first experience link (rendered client side).
  const href = await step('Find the first experience link', async () => {
    await page.goto('/find-tourist-guide');
    const link = page.locator('a[href*="/find-tourist-guide/details/"]').first();
    await link.waitFor({ state: 'attached', timeout: 20_000 });
    const value = await link.getAttribute('href');
    expect(value).toBeTruthy();
    return value!;
  });

  // Step 2: open it and scroll.
  await step('Open the experience and scroll 600 px', async () => {
    await page.goto(href);
    await page.mouse.wheel(0, 600);
    await page.evaluate(() => window.scrollBy(0, 600));
  });

  // Step 3: the sticky bar sits on the bottom edge of the viewport.
  const bar = page.locator('div.d-md-none').filter({ hasText: 'Check Availability' }).filter({ hasText: /from\s*[^\d\s]{0,4}\s*\d/ }).last();
  await step('Sticky bar visible at the bottom edge', async () => {
    await expect(bar).toBeVisible({ timeout: 20_000 });
    const box = await bar.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box).not.toBeNull();
    expect(Math.abs(box!.y + box!.height - viewport.height), 'bar bottom vs viewport bottom (px)').toBeLessThanOrEqual(4);
  });

  // Step 4: on a desktop viewport the bar is hidden.
  await step('Bar hidden at 1280x800', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(bar).toBeHidden();
  });
});
