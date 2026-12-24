import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('SEO-001 | Unknown pages return a real 404 status and the home page returns 200', { tag: ['@seo', '@prod-readonly'] }, async ({
  request,
}) => {
  // Step 1: A random path that does not exist.
  await step('Unknown path returns 404', async () => {
    const response = await request.get(`/this-page-does-not-exist-${Date.now().toString(36)}`);
    expect(response.status()).toBe(404);
  });

  // Step 2: An experience id that does not exist.
  await step('Unknown experience id returns 404', async () => {
    const response = await request.get('/experience-detail/99999999');
    expect(response.status()).toBe(404);
  });

  // Step 3: The home page still works.
  await step('Home returns 200', async () => {
    const response = await request.get('/');
    expect(response.status()).toBe(200);
  });
});
