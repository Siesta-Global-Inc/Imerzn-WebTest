import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

const LOCALES = ['es', 'fr', 'de'];

test('I18N-001 | Locale prefix pages render localized, with hreflang alternates', { tag: ['@public', '@i18n'] }, async ({
  page,
}) => {
  for (const code of LOCALES) {
    // Each locale: the listing page loads in that language and declares its alternates.
    await step(`/${code}/find-tourist-guide renders in ${code}`, async () => {
      await page.goto(`/${code}/find-tourist-guide`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('lang', code, { timeout: 30_000 });
      const heading = page.getByRole('heading', { level: 1 }).first();
      await expect(heading).toBeVisible();
      await expect(heading).not.toHaveText(/^404/);
      const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll(
        (links) => links.map((link) => link.getAttribute('hreflang')),
      );
      expect(alternates, `hreflang on /${code}/find-tourist-guide`).toEqual(expect.arrayContaining(['en', code]));
    });
  }

  // The localized home page shows the same language.
  await step('/es home is Spanish', async () => {
    await page.goto('/es', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Stories, Not Stops');
  });
});
