import test from "node:test";
import assert from "node:assert/strict";
import {
  buildHomeJsonLd,
  buildPricingMarkdown,
  buildProfileJsonLd,
  buildRootLlmsTxt,
} from "../rootDiscovery.ts";
import {
  FREE_COPILOT_LIMIT,
  FREE_MONTHLY_CHAT_LIMIT,
  PRO_ANNUAL_USDC,
  PRO_MONTHLY_CHAT_LIMIT,
  PRO_MONTHLY_USDC,
} from "../../billing/plans.ts";

test("buildRootLlmsTxt includes canonical links and zero expired basetree.xyz", () => {
  const txt = buildRootLlmsTxt("https://basetree.app/");
  assert.match(txt, /https:\/\/basetree\.app\/pricing\.md/);
  assert.match(txt, /0xsamy\.base\.eth/);
  assert.doesNotMatch(txt, /basetree\.xyz/i);
});

test("buildPricingMarkdown mirrors exact Free and Pro constants from plans.ts", () => {
  const md = buildPricingMarkdown("https://basetree.app");
  assert.match(md, new RegExp(`${FREE_MONTHLY_CHAT_LIMIT} messages`));
  assert.match(md, new RegExp(`${FREE_COPILOT_LIMIT} drafting sessions`));
  assert.match(md, new RegExp(`\\$${PRO_MONTHLY_USDC} USDC`));
  assert.match(md, new RegExp(`\\$${PRO_ANNUAL_USDC} USDC`));
  assert.match(md, new RegExp(`${PRO_MONTHLY_CHAT_LIMIT.toLocaleString("en-US")} messages`));
});

test("buildHomeJsonLd and buildProfileJsonLd emit valid schema.org graphs and https sameAs links", () => {
  const home = buildHomeJsonLd("https://basetree.app", [
    { q: "What is BaseTree?", aText: "On-chain AI profile studio for Base domains." },
  ]);
  assert.equal(home.length, 3);
  assert.equal(home[2]["@type"], "FAQPage");

  const profile = buildProfileJsonLd({
    origin: "https://basetree.app",
    domainName: "0xsamy.base.eth",
    displayName: "0xsamy",
    bio: "Building on Base",
    socials: { "com.twitter": "samywalters", "com.github": "sam-shariat" },
    skills: "TypeScript, Base",
  });
  assert.equal(profile["@type"], "ProfilePage");
  assert.deepEqual(profile.mainEntity.sameAs, [
    "https://x.com/samywalters",
    "https://github.com/sam-shariat",
  ]);
});
