import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

const PAGES = ['/', '/find-tourist-guide', '/claude-mcp'];

test('SEO-003 | Pages have one h1 and valid JSON-LD with no supplier names', { tag: ['@seo', '@prod-readonly'] }, async ({ request }) => {
  for (const path of PAGES) {
    // Step: fetch the server-rendered HTML.
    const html = await step(`Fetch ${path}`, async () => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      return response.text();
    });

    // Step: exactly one h1 in the SSR HTML.
    await step(`One h1 on ${path}`, async () => {
      const count = (html.match(/<h1[\s>]/gi) ?? []).length;
      expect(count, `h1 count on ${path}`).toBe(1);
    });

    // Step: every JSON-LD block parses, and none names a supplier.
    await step(`JSON-LD valid and clean on ${path}`, async () => {
      const blocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
      expect(blocks.length, `JSON-LD blocks on ${path}`).toBeGreaterThan(0);
      for (const block of blocks) {
        expect(() => JSON.parse(block)).not.toThrow();
      }
      expect(blocks.join('\n')).not.toMatch(/bokun|oddball/i);
    });
  }
});
