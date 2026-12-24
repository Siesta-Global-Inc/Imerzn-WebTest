import { expect, test } from '@fixtures/test';
import { step } from '@helpers/step';

test('MCP-001 | Claude MCP landing page is linked from home and shows the connect options', { tag: ['@public', '@mcp'] }, async ({
  page, siteHeader, request,
}) => {
  // Step 1: The home page links to the landing page.
  await step('Home page links to /claude-mcp', async () => {
    await siteHeader.openHome();
    const badge = page.getByRole('link', { name: /Claude MCP/ }).first();
    await expect(badge).toBeVisible({ timeout: 30_000 });
    await expect(badge).toHaveAttribute('href', '/claude-mcp');
    await badge.click();
    await expect(page).toHaveURL(/\/claude-mcp/);
  });

  // Step 2: The page shows its headline, connect options, and copy buttons.
  await step('Landing page shows the connect options', async () => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Claude MCP');
    await expect(page.getByRole('heading', { name: 'Connect & Consume Imerzn MCP' })).toBeVisible();
    for (const option of ['Streamable HTTP MCP Endpoint', 'MCP Discovery Manifest', 'OpenAPI 3.1 Specification', 'LLM & AI Agent Guides']) {
      await expect(page.getByRole('heading', { name: option })).toBeVisible();
    }
    expect(await page.getByRole('button', { name: /^Copy/ }).count()).toBeGreaterThanOrEqual(4);
  });

  // Step 3: The page does not name internal suppliers.
  await step('No internal supplier names on the page', async () => {
    await expect(page.getByRole('main').first()).not.toContainText(/bokun|oddball/i);
  });

  // Step 4: The public discovery files it points to respond.
  await step('Discovery files respond', async () => {
    for (const file of ['/openapi.json', '/llms.txt']) {
      const response = await request.get(file);
      expect(response.status(), file).toBe(200);
    }
  });
});
