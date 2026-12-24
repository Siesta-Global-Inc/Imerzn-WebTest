import { readCreatedContent } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { MyExperiencesPage } from '@pages/localite/my-experiences-page';
import { GroupPricingEditor } from '@pages/localite/native-pricing-editors';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * EXP-005: "Priced per" control in the Edit Experience form. Flag native_group_pricing_enabled.
 * Source: FE components/main/groupPricing/GroupPricingEditor.js (radiogroup "Priced per", radios
 * "Per person" / "Per group", data-testid group-bands-table / per-person-price-hint),
 * editExperience/EditExperience.js onPricingUnitChange (switching to per person blanks the Price field),
 * utils/postGroupPricingForm.js perPersonPriceError (hint shown only for a post STORED as per group).
 * The created experience is per person, so the "requires a new price" hint is asserted only if it appears.
 * The final Update / Publish button is never clicked; the form is left unsaved.
 */
test('EXP-005 | Switching to per person blanks the price; per group shows the band table', { tag: ['@localite', '@authed-new'] }, async ({
  page, session, localite,
}) => {
  test.setTimeout(120_000);
  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run EXP-002 first).');
  const title = experienceTitle!;
  const editor = new GroupPricingEditor(page);

  await step('Open the experience edit form', async () => {
    await session.signIn(localite);
    const list = new MyExperiencesPage(page);
    await list.open();
    await list.editLink(title).click();
    await expect(page).toHaveURL(/\/edit-experience\/\d+/);
    await expect(editor.priceField).toBeVisible({ timeout: 30_000 });
  });

  const present = await editor.root.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
  test.skip(!present, 'Priced per control not shown: flag native_group_pricing_enabled is OFF.');

  await step('A per-person post starts on Per person', async () => {
    await expect(editor.perPerson).toBeChecked();
    await expect(editor.bandsTable).toBeHidden();
  });

  await step('Per group shows the group size bands table', async () => {
    await editor.pick(editor.perGroup);
    await expect(editor.bandsTable).toBeVisible();
    await page.getByLabel('Band 1 to (people)').fill('10');
    await page.getByLabel('Band 1 price per group').fill('500');
  });

  await step('Back to Per person: bands are gone and the Price field is blank', async () => {
    const dialogs = await editor.pick(editor.perPerson);
    // Typed band data triggers the "Switching clears the pricing ... Continue?" confirm.
    expect(dialogs.join(' ')).toContain('Switching clears the pricing');
    await expect(editor.bandsTable).toBeHidden();
    await expect(editor.priceField).toHaveValue('');
  });

  await step('If the hint is shown (post stored per group) it asks for a new per-person price', async () => {
    if (await editor.perPersonHint.isVisible()) {
      await expect(editor.perPersonHint).toContainText('enter a new per-person price');
    }
  });
  // Leave without saving.
});
