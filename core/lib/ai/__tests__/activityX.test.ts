import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchVerifiedXTimeline,
  parseApifyTweets,
  parseTwitterApiIoTweets,
} from "../activityX.ts";
import { createMemoryCacheStore } from "../../cache/upstash.ts";

const now = Date.parse("2026-12-14T12:00:00Z");
const postId = (time: number) => ((BigInt(time) - 1288834974657n) << 22n).toString();
const validId = postId(now - 2 * 3600_000);
const staleId = postId(now - 45 * 86_400_000);

test("parseTwitterApiIoTweets verifies author/snowflake, excludes retweets and stale posts", () => {
  const payload = {
    status: "success",
    data: {
      tweets: [
        {
          id: validId,
          url: `https://x.com/samywalters/status/${validId}`,
          text: "Shipping BaseTree updates live today.",
          likeCount: 19,
          retweetCount: 4,
          author: { userName: "samywalters" },
        },
        {
          id: staleId,
          url: `https://x.com/samywalters/status/${staleId}`,
          text: "Old post outside window",
          author: { userName: "samywalters" },
        },
        {
          id: validId,
          url: `https://x.com/otheruser/status/${validId}`,
          text: "Spoofed author",
          author: { userName: "otheruser" },
        },
        {
          id: validId,
          url: `https://x.com/samywalters/status/${validId}`,
          text: "RT someone else",
          retweeted_tweet: { id: "123" },
          author: { userName: "samywalters" },
        },
      ],
    },
  };

  const posts = parseTwitterApiIoTweets(payload, "samywalters", 30, now);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].platform, "x");
  assert.equal(posts[0].author, "@samywalters");
  assert.equal(posts[0].likes, 19);
  assert.equal(posts[0].reposts, 4);
  assert.equal(posts[0].date, new Date(now - 2 * 3600_000).toISOString());
});

test("parseApifyTweets extracts verified posts and discards wrong handles", () => {
  const posts = parseApifyTweets(
    [
      {
        id: validId,
        text: "Testing Apify scraper output",
        likeCount: 7,
        author: { userName: "SamyWalters" },
      },
      {
        id: validId,
        text: "Wrong author handle",
        author: { userName: "stranger" },
      },
    ],
    "samywalters",
    30,
    now
  );
  assert.equal(posts.length, 1);
  assert.equal(posts[0].text, "Testing Apify scraper output");
  assert.equal(posts[0].likes, 7);
});

test("fetchVerifiedXTimeline uses Redis cache on repeat hits and falls back from TwitterAPI.io to Apify and stale cache", async () => {
  const cache = createMemoryCacheStore();
  let calls = 0;

  const first = await fetchVerifiedXTimeline("samywalters", 30, {
    cache,
    now,
    twitterApiIoKey: "bad-key",
    apifyToken: "good-apify",
    fetcher: (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls++;
      const url = String(input);
      if (url.includes("twitterapi.io")) {
        assert.equal(new Headers(init?.headers).get("X-API-Key"), "bad-key");
        return new Response("Unauthorized", { status: 401 });
      }
      if (url.includes("api.apify.com")) {
        assert.equal(
          new Headers(init?.headers).get("Authorization"),
          "Bearer good-apify"
        );
        return new Response(
          JSON.stringify([
            {
              id: validId,
              text: "Apify fallback post",
              author: { userName: "samywalters" },
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      throw new Error("Unexpected call");
    }) as typeof fetch,
  });

  assert.equal(calls, 2);
  assert.equal(first.length, 1);
  assert.equal(first[0].text, "Apify fallback post");

  // Repeat read within 30m hits fresh cache without calling upstream
  const second = await fetchVerifiedXTimeline("samywalters", 30, {
    cache,
    now: now + 60_000,
    twitterApiIoKey: "bad-key",
    fetcher: (async () => {
      throw new Error("Should not hit upstream on cache hit");
    }) as typeof fetch,
  });
  assert.equal(second.length, 1);
  assert.equal(calls, 2);
});

test("parseApifyTweets falls back to last 10 verified older tweets when past 30 days have none", () => {
  const olderTweets = Array.from({ length: 12 }, (_, idx) => {
    const id = postId(now - (45 + idx) * 86_400_000);
    return {
      id,
      text: `Older verified post #${idx + 1}`,
      author: { userName: "samywalters" },
    };
  });
  const posts = parseApifyTweets(olderTweets, "samywalters", 30, now);
  assert.equal(posts.length, 10);
  assert.equal(posts[0].text, "Older verified post #1");
  assert.equal(posts[9].text, "Older verified post #10");
});
