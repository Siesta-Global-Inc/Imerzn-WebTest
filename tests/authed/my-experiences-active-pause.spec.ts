import { readCreatedContent } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { isListedPublicly, MyExperiencesPage } from '@pages/localite/my-experiences-page';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

// Skip before fixtures load: the localite fixture throws when the saved account is missing.
test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * EXP-003: Active/Pause switch on My Experiences. Source: FE myExperiencesPage/MyExperiencesPage.jsx
 * (role="switch", aria-label "Active: <title>", toasts "Experience paused" / "Experience is live",
 * not shown on GENERAL rows or drafts). Public search: /find-tourist-guide.
 * UNVERIFIED: that the public search drops a paused post immediately (listing caches); the checks poll.
 * The original Active/Paused state is restored in finally.
 */
test('EXP-003 | Pausing an experience hides it from public search, resuming shows it again', { tag: ['@localite', '@authed-new'] }, async ({
  page, browser, session, localite,
}) => {
  test.setTimeout(240_000);
  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run EXP-002 first).');
  const title = experienceTitle!;
  const list = new MyExperiencesPage(page);

  await step('Sign in as the localite and open My Experiences', async () => {
    await session.signIn(localite);
    await list.open();
    await expect(list.row(title)).toBeVisible();
  });

  // Step 2: the created (EXPERIENCE) row has the switch.
  await expect(list.activeSwitch(title)).toBeVisible();
  const wasActive = await list.isActive(title);

  try {
    await step('Make sure it is active and listed publicly', async () => {
      await list.setActive(title, true);
      await expect.poll(() => isListedPublicly(browser, title), { timeout: 60_000, intervals: [3_000] }).toBe(true);
    });

    await step('Pause it: badge says Paused and public search no longer finds it', async () => {
      await list.setActive(title, false);
      await expect.poll(() => isListedPublicly(browser, title), { timeout: 90_000, intervals: [5_000] }).toBe(false);
    });

    await step('Resume it: public search finds it again', async () => {
      await list.setActive(title, true);
      await expect.poll(() => isListedPublicly(browser, title), { timeout: 90_000, intervals: [5_000] }).toBe(true);
    });
  } finally {
    // Restore the state the experience had before the test.
    await page.goto('/dashboard/my-experiences');
    if (await list.activeSwitch(title).isVisible().catch(() => false)) {
      await list.setActive(title, wasActive).catch((error) => console.error('Could not restore Active state:', error));
    }
  }
});
