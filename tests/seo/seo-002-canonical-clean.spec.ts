import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

const ORIGIN = 'https://imerzn.com';
const CASES: Array<{ url: string; path: string }> = [
  { url: '/?src=mcp', path: '/' },
  { url: '/find-tourist-guide?src=qr&utm_source=x', path: '/find-tourist-guide' },
  { url: '/claude-mcp?src=qr', path: '/claude-mcp' },
];

test('SEO-002 | Canonical link ignores tracking query strings', { tag: ['@seo', '@prod-readonly'] }, async ({ request }) => {
  for (const { url, path } of CASES) {
    // Step: fetch the page with tracking params and read its canonical link.
    await step(`Canonical for ${url}`, async () => {
      const response = await request.get(url);
      expect(response.status()).toBe(200);
      const html = await response.text();
      const tag = html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/i)?.[0];
      expect(tag, 'canonical link present').toBeTruthy();
      const href = tag!.match(/\bhref=["']([^"']+)["']/i)?.[1];
      expect(href, 'canonical href present').toBeTruthy();
      expect(href).not.toContain('?');
      expect(href!.replace(/\/$/, '')).toBe(`${ORIGIN}${path}`.replace(/\/$/, ''));
    });
  }
});
