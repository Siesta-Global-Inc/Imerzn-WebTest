import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('PRT-001 | Partner page explains the program and its apply form validates input', { tag: ['@public', '@partner'] }, async ({
  page, partnerPage,
}) => {
  // Requests the form must not make while it is invalid (analytics beacons are ignored).
  const analyticsHost = /google|doubleclick|googlesyndication|facebook|clarity|hotjar/i;
  const apiPosts: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && !analyticsHost.test(request.url())) apiPosts.push(request.url());
  });

  // Step 1: Open the page and check the headline and the three partner groups.
  await step('Open /partner', async () => {
    await partnerPage.open();
    await expect(partnerPage.heading).toHaveText('Sell your experiences with Imerzn');
    for (const group of ['Bokun suppliers', 'Oddball', 'Native experience providers']) {
      await expect(page.getByRole('heading', { name: group, level: 3 })).toBeVisible();
    }
  });

  // Step 2: The apply link goes to the form on the same page.
  await step('Apply link opens the form', async () => {
    await partnerPage.applyLink.click();
    await expect(page).toHaveURL(/\/partner#partner-apply/);
    await expect(partnerPage.applyHeading).toBeVisible();
    await expect(partnerPage.partnerTypeSelect).toBeVisible();
  });

  // Step 3: An empty submit shows the three field errors and sends nothing to the API.
  await step('Empty submit shows errors and sends nothing', async () => {
    await partnerPage.submitButton.click();
    await expect(page.getByText('Please choose your partner type.')).toBeVisible();
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    await expect(page.getByText('Please enter your business name.')).toBeVisible();
    expect(apiPosts, 'No API POST for an invalid form').toEqual([]);
  });

  // Step 4: A malformed email keeps its error.
  await step('Malformed email keeps its error', async () => {
    await partnerPage.emailInput.fill('not-an-email');
    await partnerPage.submitButton.click();
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    expect(apiPosts).toEqual([]);
  });
});
