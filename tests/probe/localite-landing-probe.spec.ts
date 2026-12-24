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

  // 4: Edit Profile. PRF-002 saw a blank page after clicking it (CI 2026-12-24).
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`.slice(0, 300)));
  page.on('console', (message) => { if (message.type() === 'error') problems.push(`console: ${message.text()}`.slice(0, 300)); });
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`HTTP ${response.status()} ${response.url()}`.slice(0, 300)); });
  await page.goto(`/guide_detailed_page/${slug}`);
  const editLink = page.getByRole('link', { name: 'Edit Profile', exact: true });
  console.info(`[PROBE] Edit Profile link count=${await editLink.count()} href=${(await editLink.first().getAttribute('href').catch(() => null)) ?? 'none'}`);
  if (await editLink.count()) {
    await editLink.first().click();
    await page.waitForTimeout(6_000);
    console.info(`[PROBE] 4 after Edit Profile url=${page.url()} bodyTextLength=${(await page.locator('body').innerText()).length}`);
    await show('4 after Edit Profile');
    console.info(`[PROBE] 4 problems:\n${problems.join('\n') || '(none)'}`);
  }

  expect(true).toBe(true);
});

test('PROBE-002 | What a traveler sees after login (diagnostic, no assertions)', { tag: ['@probe'] }, async ({
  page, session, traveler,
}) => {
  test.setTimeout(120_000);
  await session.signIn(traveler);
  await page.waitForTimeout(5_000);
  const aria = (await page.locator('body').ariaSnapshot()).slice(0, 6000);
  console.info(`[PROBE2] url=${page.url()}\n[PROBE2] aria:\n${aria}`);
  console.info(`[PROBE2] banner count=${await page.getByRole('banner').count()} profileImg=${await page.getByRole('banner').getByRole('img', { name: 'Profile' }).count()} anyProfileImg=${await page.getByRole('img', { name: 'Profile' }).count()}`);
  expect(true).toBe(true);
});
