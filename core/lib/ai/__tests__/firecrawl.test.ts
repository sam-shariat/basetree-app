import test from "node:test";
import assert from "node:assert/strict";
import { firecrawlScrapeMarkdown, firecrawlSearch } from "../firecrawl.ts";
import { createMemoryCacheStore } from "../../cache/upstash.ts";

test("firecrawlSearch validates queries, caches results in Redis/memory, and strips unsafe URLs", async () => {
  const cache = createMemoryCacheStore();
  let calls = 0;

  const results = await firecrawlSearch("BaseTree AI agents", 3, {
    apiKey: "fc-test-key",
    cache,
    fetcher: (async (input, init) => {
      calls++;
      assert.equal(String(input), "https://api.firecrawl.dev/v2/search");
      assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer fc-test-key");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.limit, 3);
      assert.deepEqual(body.sources, ["web"]);
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            web: [
              { url: "http://127.0.0.1/internal", title: "Unsafe" },
              { url: "https://basetree.app/0xsamy.base.eth", title: "0xsamy", description: "Base builder" },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch,
  });

  assert.equal(calls, 1);
  assert.equal(results?.length, 1);
  assert.equal(results?.[0].url, "https://basetree.app/0xsamy.base.eth");

  // Repeat call hits cache without extra API spend
  const cached = await firecrawlSearch("BaseTree AI agents", 3, {
    apiKey: "fc-test-key",
    cache,
    fetcher: (async () => {
      throw new Error("Should not call Firecrawl on cache hit");
    }) as typeof fetch,
  });
  assert.equal(cached?.length, 1);
  assert.equal(calls, 1);
});

test("firecrawlScrapeMarkdown blocks SSRF URLs and caches Markdown scrapes by normalized URL", async () => {
  const cache = createMemoryCacheStore();
  let calls = 0;

  await assert.rejects(
    firecrawlScrapeMarkdown("http://169.254.169.254/latest/meta-data", {
      apiKey: "fc-test-key",
      cache,
    }),
    /https|private/i
  );

  const page = await firecrawlScrapeMarkdown("https://basetree.app", {
    apiKey: "fc-test-key",
    cache,
    fetcher: (async (input, init) => {
      calls++;
      assert.equal(String(input), "https://api.firecrawl.dev/v2/scrape");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.onlyMainContent, true);
      assert.deepEqual(body.formats, ["markdown"]);
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            metadata: { title: "BaseTree", description: "On-chain profiles" },
            markdown: "# BaseTree\n\nBuild on Base.",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch,
  });

  assert.equal(calls, 1);
  assert.equal(page?.title, "BaseTree");
  assert.match(page?.markdown || "", /Build on Base/);

  const second = await firecrawlScrapeMarkdown("https://basetree.app/", {
    apiKey: "fc-test-key",
    cache,
    fetcher: (async () => {
      throw new Error("Cache hit expected");
    }) as typeof fetch,
  });
  assert.equal(second?.title, "BaseTree");
  assert.equal(calls, 1);
});
