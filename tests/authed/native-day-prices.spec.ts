import { readCreatedContent } from '@data/state/created-localite';
import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';
import { MyExperiencesPage } from '@pages/localite/my-experiences-page';
import { PriceRulesEditor } from '@pages/localite/native-pricing-editors';
import { NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE } from './_gate';

test.skip(!NEW_AUTHED, NEW_AUTHED_SKIP_MESSAGE);

/*
 * EXP-004: day-price editor in the Edit Experience form. Flag native_price_rules_enabled.
 * Source: FE components/main/priceRules/PriceRulesEditor.js (checkbox "Different prices by day",
 * data-testid price-rules-*), utils/postPriceRulesForm.js (commit f3615b25: switching off restores the
 * standard price when the form is saved).
 * Nothing is saved: the test leaves the form without clicking Update, so the shared experience is unchanged.
 * UNVERIFIED: the restore-on-save itself (needs a save); here we check the Price field is untouched after off.
 */
test('EXP-004 | Day-price editor takes weekday, weekend and special-date prices; off restores the standard price', { tag: ['@localite', '@authed-new'] }, async ({
  page, session, localite,
}) => {
  test.setTimeout(120_000);
  const { experienceTitle } = await readCreatedContent(localite.email);
  test.skip(!experienceTitle, 'No created experience recorded (run EXP-002 first).');
  const title = experienceTitle!;
  const editor = new PriceRulesEditor(page);

  await step('Open the experience edit form', async () => {
    await session.signIn(localite);
    const list = new MyExperiencesPage(page);
    await list.open();
    await list.editLink(title).click();
    await expect(page).toHaveURL(/\/edit-experience\/\d+/);
    await expect(editor.priceField).toBeVisible({ timeout: 30_000 });
  });

  // Flag OFF (or per-person tiers present): the editor is not rendered.
  const present = await editor.toggle.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
  test.skip(!present, 'Day-price editor not shown: flag native_price_rules_enabled is OFF (or the post has price tiers).');

  const standardPrice = await editor.priceField.inputValue();

  await step('Switch the editor on: the standard price is pre-filled', async () => {
    await editor.toggle.check();
    await expect(editor.baseInput).toHaveValue(standardPrice);
    await expect(editor.offText).toBeHidden();
  });

  await step('Weekday, weekend and special-date prices are accepted', async () => {
    await editor.applyWeekdays('80');
    for (const day of ['mon', 'tue', 'wed', 'thu', 'fri'] as const) {
      await expect(editor.dayInput(day)).toHaveValue('80');
    }
    await editor.applyWeekends('120');
    for (const day of ['sat', 'sun'] as const) {
      await expect(editor.dayInput(day)).toHaveValue('120');
    }
    const future = new Date(Date.now() + 45 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    await editor.addSpecialDate(future, '150');
    await expect(page.getByTestId('price-rules-override-row')).toHaveCount(1);
    await expect(editor.error).toBeHidden();
  });

  await step('Switch the editor off: day prices are hidden and the Price field is the standard price', async () => {
    await editor.toggle.uncheck();
    await expect(editor.offText).toBeVisible();
    await expect(editor.dayInput('mon')).toBeHidden();
    await expect(editor.priceField).toHaveValue(standardPrice);
  });
  // Leave without saving.
});
