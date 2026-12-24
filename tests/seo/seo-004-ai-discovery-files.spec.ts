import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('SEO-004 | robots.txt, llms.txt, openapi.json, sitemaps and the merchant feed are served', { tag: ['@seo', '@prod-readonly'] }, async ({
  request,
}) => {
  // Step 1: robots.txt names the AI crawlers and the sitemap.
  await step('robots.txt', async () => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    const text = await response.text();
    for (const bot of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'OAI-SearchBot', 'Google-Extended']) {
      expect(text, `robots.txt lists ${bot}`).toMatch(new RegExp(`^User-agent:\\s*${bot}\\s*$`, 'im'));
    }
    expect(text).toMatch(/^Sitemap:/im);
  });

  // Step 2: llms.txt is served and does not name suppliers.
  await step('llms.txt', async () => {
    const response = await request.get('/llms.txt');
    expect(response.status()).toBe(200);
    expect(await response.text()).not.toMatch(/bokun|oddball/i);
  });

  // Step 3: openapi.json is OpenAPI 3.x and does not name suppliers.
  await step('openapi.json', async () => {
    const response = await request.get('/openapi.json');
    expect(response.status()).toBe(200);
    const text = await response.text();
    const spec = JSON.parse(text);
    expect(String(spec.openapi)).toMatch(/^3\./);
    expect(text).not.toMatch(/bokun|oddball/i);
  });

  // Step 4: sitemap index lists children that each answer 200 with an XML type.
  await step('sitemap.xml and its children', async () => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    expect(xml).toContain('<sitemapindex');
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThan(0);
    for (const loc of locs) {
      // HEAD first (the details sitemaps are large); ranged GET if HEAD is refused.
      let child = await request.head(loc);
      if (!child.ok()) {
        child = await request.get(loc, { headers: { Range: 'bytes=0-0' } });
      }
      expect([200, 206], `${loc} status`).toContain(child.status());
      expect(child.headers()['content-type'] ?? '', `${loc} content-type`).toContain('xml');
    }
  });

  // Step 5: merchant feed (limit=3 keeps the response small; the full feed is ~114 MB).
  await step('Merchant feed with limit=3', async () => {
    const response = await request.get('/feeds/google-merchant.xml?limit=3');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type'] ?? '').toContain('application/xml');
    const body = await response.text();
    expect(body.startsWith('<?xml')).toBe(true);
    expect(body).toContain('<rss');
    expect(body).toContain('<g:id>');
    expect(body).toContain('<g:price>');
  });
});
