import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

/*
 * PRM-001: the public Premium Placement page for a guest.
 * Source: FE pages/PremiumPlacement.js. Hero h1, "Choose your tier" with a Monthly / Annual radiogroup
 * ("Billing cadence", annual is the default) and three tiers, each with a "Join <tier> - <cadence>" button.
 * /premiumplacement/success without a checkout sends a guest back to /premiumplacement (seen on dev).
 * Read-only: no Join button is clicked, so no checkout starts and no subscription is created.
 */
const TIERS = ['Preferred Partner', 'Regional Anchor', 'Exclusive Regional Flagship'];

test('PRM-001 | A guest sees three tiers, the cadence switch changes the prices, and the success page is not reachable', { tag: ['@public', '@premium'] }, async ({
  page,
}) => {
  const analyticsHost = /google|doubleclick|googlesyndication|facebook|clarity|hotjar/i;
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && !analyticsHost.test(request.url())) writes.push(`${request.method()} ${request.url()}`);
  });

  await step('Open /premiumplacement', async () => {
    await page.goto('/premiumplacement');
    await expect(page.getByRole('heading', { level: 1, name: 'Premium Placement' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Choose your tier' })).toBeVisible();
    for (const tier of TIERS) await expect(page.getByRole('heading', { level: 3, name: tier })).toBeVisible();
  });

  await step('Annual is the default and shows yearly prices', async () => {
    const group = page.getByRole('radiogroup', { name: 'Billing cadence' });
    await expect(group.getByRole('radio', { name: /^Annual/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.pp-tier__price')).toHaveText([/\$5,000 \/ yr/, /\$15,000 \/ yr/, /\$25,000 \/ yr/]);
    for (const tier of TIERS) await expect(page.getByRole('button', { name: `Join ${tier} \u2014 annual` })).toBeVisible();
  });

  await step('Switching to Monthly changes the prices and the button names', async () => {
    const group = page.getByRole('radiogroup', { name: 'Billing cadence' });
    await group.getByRole('radio', { name: 'Monthly' }).click();
    await expect(group.getByRole('radio', { name: 'Monthly' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.pp-tier__price')).toHaveText([/\$500 \/ mo/, /\$1,500 \/ mo/, /\$2,500 \/ mo/]);
    for (const tier of TIERS) await expect(page.getByRole('button', { name: `Join ${tier} \u2014 monthly` })).toBeVisible();
  });

  await step('The success page sends a guest back to the landing page', async () => {
    await page.goto('/premiumplacement/success');
    await expect(page).toHaveURL(/\/premiumplacement\/?$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Premium Placement' })).toBeVisible();
  });

  expect(writes, 'A guest looking at the page must not create anything').toEqual([]);
});
