import { readAuthData } from '@data/common/auth-data';
import { readCreatedContent, getLocaliteAccount } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { AdminPostsListPage } from '@pages/admin/admin-portal-pages';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * ADM-002: Active/Pause switch per row on the admin posts list (/dashboard/user-posts).
 * Source: AP pages/users-post/UserPostsRow.js (MUI Switch, aria-label "Pause <title>" while active,
 * "Activate <title>" while paused; drafts, galleries and GENERAL rows show text instead),
 * sections/@dashboard/user-posts/UserPostsListHead.js (search placeholder "Search title or Localite...").
 * The created experience is toggled once and put back in finally.
 */
test('ADM-002 | Admin posts list has an Active/Pause switch per row, and it toggles', { tag: ['@admin', '@authed-new'] }, async ({
  page, adminLoginPage,
}) => {
  test.setTimeout(120_000);
  const auth = await readAuthData();
  const localite = await getLocaliteAccount();
  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run EXP-002 first).');
  const title = experienceTitle!;
  const posts = new AdminPostsListPage(page);

  await step('Sign in to the admin portal and open the posts list', async () => {
    await adminLoginPage.open();
    await adminLoginPage.login(auth.adminEmail, auth.adminPassword);
    await posts.open();
    await posts.search(title);
  });

  await expect(posts.rowSwitch(title)).toBeVisible();
  const wasActive = await posts.rowSwitch(title).isChecked();

  try {
    await step('Toggle the switch and see it flip', async () => {
      await posts.setActive(title, !wasActive);
    });
    await step('Toggle it back', async () => {
      await posts.setActive(title, wasActive);
    });
  } finally {
    // Restore the original state even if a step failed.
    if (await posts.rowSwitch(title).isVisible().catch(() => false)) {
      await posts.setActive(title, wasActive).catch((error) => console.error('Could not restore Active state:', error));
    }
  }
});
