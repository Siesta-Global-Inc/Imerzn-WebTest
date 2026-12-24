import { expect, test } from '@fixtures/test';

/*
 * PROBE-001: diagnostic only, asserts nothing about the site. It prints what a localite sees after login
 * (URL and an accessibility snapshot, test accounts only) so the post-login landing page can be fixed.
 * It runs only in a targeted CI run (workflow input test_args), never in the normal full run.
 */
test.skip(process.env.RUN_PROBE !== 'true', 'Probe: only runs in a targeted CI run (workflow input test_args).');

test('PROBE-001 | What a localite sees after login (diagnostic, no assertions)', { tag: ['@probe'] }, async ({
  page, session, localite,
}) => {
  test.setTimeout(180_000);
  const show = async (label: string): Promise<void> => {
    const aria = (await page.locator('body').ariaSnapshot()).slice(0, 7000);
    console.info(`[PROBE] ${label} url=${page.url()}\n[PROBE] ${label} aria:\n${aria}`);
  };

  await session.signIn(localite);
  await page.waitForTimeout(3_000);
  await show('1 after signIn');

  const myProfile = page.getByRole('link', { name: 'My Profile' }).first();
  console.info(`[PROBE] My Profile link count=${await myProfile.count()} href=${(await myProfile.getAttribute('href').catch(() => null)) ?? 'none'}`);
  if (await myProfile.count()) {
    await myProfile.click();
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(4_000);
    await show('2 after My Profile');
  }

  const slug = new URL(page.url()).pathname.split('/').filter(Boolean).pop();
  await page.goto(`/guide_detailed_page/${slug}`);
  await page.waitForTimeout(4_000);
  await show('3 old /guide_detailed_page/<slug> URL');

  expect(true).toBe(true);
});
