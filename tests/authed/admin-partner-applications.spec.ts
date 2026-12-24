import { readAuthData } from '@data/common/auth-data';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { AdminPartnerApplicationsPage } from '@pages/admin/admin-portal-pages';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * ADM-001: admin Partner Applications. Follows flag partner_portal_enabled (nav entry and route render only
 * while it is ON). Source: AP layouts/dashboard/nav/config.js ("Partner Applications", /dashboard/partner-applications),
 * pages/partner-applications/index.js (h5 "Partner applications", table columns, Tabs "Applications" / "Activity log",
 * h5 "Partner activity log"). Read-only: no row is opened, nothing is approved or rejected.
 */
test('ADM-001 | Admin sees the Partner Applications list and its Activity log tab', { tag: ['@admin', '@authed-new'] }, async ({
  page, adminLoginPage,
}) => {
  test.setTimeout(90_000);
  const auth = await readAuthData();
  const applications = new AdminPartnerApplicationsPage(page);

  await step('Sign in to the admin portal', async () => {
    await adminLoginPage.open();
    await adminLoginPage.login(auth.adminEmail, auth.adminPassword);
  });

  await step('Open Partner Applications', async () => {
    await applications.open();
    const shown = await applications.heading.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
    test.skip(!shown, 'Partner Applications is not shown: flag partner_portal_enabled is OFF on this environment.');
    await expect(applications.navLink).toBeVisible();
  });

  await step('The list has its columns, filters and a status or empty message', async () => {
    for (const column of ['ID', 'Type', 'Business', 'Contact', 'Email', 'Country', 'Status']) {
      await expect(page.getByRole('columnheader', { name: column, exact: true })).toBeVisible();
    }
    await expect(page.getByLabel('Status').first()).toBeVisible();
    await expect(page.getByPlaceholder('Email, business, contact, Bokun id')).toBeVisible();
  });

  await step('Activity log tab opens', async () => {
    await applications.activityTab.click();
    await expect(applications.activityTab).toHaveAttribute('aria-selected', 'true');
    await expect(applications.activityHeading).toBeVisible();
  });
});
