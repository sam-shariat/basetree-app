import test from "node:test";
import assert from "node:assert/strict";
import { privateKeyToAccount } from "viem/accounts";
import { isDefaultAiConfig, normalizeAiConfig } from "../config.ts";
import { computeInboxNotificationDelta } from "../inboxNotifications.ts";
import {
  buildDealDeskAuthMessage,
  buildWebhookDeliveryPayload,
  maskWebhookUrl,
  normalizeDealDeskConfig,
  sanitizeDealBriefInput,
  verifyDealDeskOwnerAuth,
  type SanitizedDealBrief,
} from "../dealDesk.ts";
import { createMemoryDealDeskStore } from "../dealDeskStore.ts";

const TEST_OWNER_PK =
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as const;

test("normalizeDealDeskConfig and normalizeAiConfig NEVER serialize webhook secrets into xyz.basetree.ai", () => {
  const cfg = normalizeAiConfig({
    dealDesk: {
      enabled: true,
      categories: ["Audits", "<script>alert(1)</script>Advisory"],
      minBudgetUsd: 2500,
      introFeeUsdc: "$5",
      qualifyingPrompt: "Include GitHub link <b>please</b>",
      // Simulated accidental secret fields that MUST be stripped:
      webhookUrl: "https://discord.com/api/webhooks/123456/SUPER_SECRET_TOKEN",
      botToken: "tg_bot_secret_999",
    } as any,
  });

  const serialized = JSON.stringify(cfg);
  assert.equal(serialized.includes("SUPER_SECRET_TOKEN"), false);
  assert.equal(serialized.includes("tg_bot_secret_999"), false);
  assert.equal(serialized.includes("webhookUrl"), false);
  assert.equal(serialized.includes("<script>"), false);

  assert.equal(cfg.dealDesk?.enabled, true);
  assert.equal(cfg.dealDesk?.minBudgetUsd, 2500);
  assert.equal(cfg.dealDesk?.introFeeUsdc, "5.00");

  const direct = normalizeDealDeskConfig({ introFeeUsdc: "-2" });
  assert.equal(direct.introFeeUsdc, undefined);
});

test("sanitizeDealBriefInput strips HTML/injection markers and validates required fields", () => {
  const okRes = sanitizeDealBriefInput({
    basename: "0xsamy.base.eth",
    category: "<b>Smart Contract Audits</b>",
    summary:
      "Need a Base L2 Solidity security audit for our vault.<script>evil()</script>",
    budget: "$3,000 USDC",
    timeline: "2 weeks",
    contact: "@builder_tg",
    senderName: "Alice",
    senderAddress: "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9",
  });

  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.brief.category, "Smart Contract Audits");
    assert.equal(okRes.brief.summary.includes("<script>"), false);
    assert.equal(okRes.brief.contact, "@builder_tg");
  }

  const tooShort = sanitizeDealBriefInput({
    basename: "0xsamy.base.eth",
    category: "Advisory",
    summary: "Hi",
    contact: "@builder",
  });
  assert.equal(tooShort.ok, false);

  const missingContact = sanitizeDealBriefInput({
    basename: "0xsamy.base.eth",
    category: "Advisory",
    summary: "We want to collaborate on a Base mini-app launch.",
    contact: "",
  });
  assert.equal(missingContact.ok, false);
});

test("verifyDealDeskOwnerAuth verifies EIP-191 signature, ownership, and rejects non-owners & expired timestamps", async () => {
  const account = privateKeyToAccount(TEST_OWNER_PK);
  const now = 1_796_800_000_000;
  const message = buildDealDeskAuthMessage({
    basename: "0xsamy.base.eth",
    action: "save_destination",
    timestamp: now,
  });
  const signature = await account.signMessage({ message });

  // Valid owner succeeds
  const valid = await verifyDealDeskOwnerAuth(
    {
      basename: "0xsamy.base.eth",
      action: "save_destination",
      address: account.address,
      timestamp: now,
      signature,
    },
    {
      nowMs: now + 5_000,
      checkCanManage: async () => true,
    }
  );
  assert.equal(valid.ok, true);

  // Non-owner MUST be rejected even with valid signature
  const nonOwner = await verifyDealDeskOwnerAuth(
    {
      basename: "0xsamy.base.eth",
      action: "save_destination",
      address: account.address,
      timestamp: now,
      signature,
    },
    {
      nowMs: now + 5_000,
      checkCanManage: async () => false,
    }
  );
  assert.equal(nonOwner.ok, false);

  // Expired timestamp MUST be rejected
  const expired = await verifyDealDeskOwnerAuth(
    {
      basename: "0xsamy.base.eth",
      action: "save_destination",
      address: account.address,
      timestamp: now,
      signature,
    },
    {
      nowMs: now + 20 * 60_000,
      checkCanManage: async () => true,
    }
  );
  assert.equal(expired.ok, false);

  // Mismatched action MUST be rejected
  const wrongAction = await verifyDealDeskOwnerAuth(
    {
      basename: "0xsamy.base.eth",
      action: "list_inbox",
      address: account.address,
      timestamp: now,
      signature,
    },
    {
      nowMs: now + 5_000,
      checkCanManage: async () => true,
    }
  );
  assert.equal(wrongAction.ok, false);
});

test("maskWebhookUrl, buildWebhookDeliveryPayload, and DealDeskStore handle destinations and inbox", async () => {
  const discordUrl = "https://discord.com/api/webhooks/12345/secret-token-xyz";
  const masked = maskWebhookUrl(discordUrl);
  assert.equal(masked.includes("secret-token-xyz"), false);
  assert.match(masked, /discord\.com/);

  const brief: SanitizedDealBrief = {
    id: "brief-1",
    basename: "0xsamy.base.eth",
    category: "Advisory",
    summary: "Looking for a Base protocol architecture review.",
    budget: "$2,000 USDC",
    timeline: "Next week",
    contact: "@founder",
    senderName: "Founder",
    senderAddress: "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9",
    senderBasename: "jesse.base.eth",
    senderVerifiedBaseTxCount: 50,
    x402FeePaidUsdc: "1.00",
    createdAt: Date.now(),
  };

  const discordPayload = buildWebhookDeliveryPayload(discordUrl, brief);
  assert.equal(discordPayload.username, "BaseTree Deal Desk");
  assert.match(String(discordPayload.content), /0xsamy\.base\.eth/);

  const slackPayload = buildWebhookDeliveryPayload(
    "https://hooks.slack.com/services/T00/B00/SECRET",
    brief
  );
  assert.match(String(slackPayload.text), /Advisory/);

  const store = createMemoryDealDeskStore();
  await store.appendBrief("0xsamy.base.eth", brief);
  const items = await store.listBriefs("0xsamy.base.eth");
  assert.equal(items.length, 1);
  assert.equal(items[0].id, "brief-1");
});

test("Requests Inbox defaults enabled ON while preserving explicit opt-out and isDefaultAiConfig", () => {
  const defaultCfg = normalizeAiConfig(null);
  assert.equal(defaultCfg.dealDesk?.enabled, true);
  assert.equal(isDefaultAiConfig(defaultCfg), true);

  const pausedCfg = normalizeAiConfig({ dealDesk: { enabled: false, categories: ["Advisory", "Partnerships"] } });
  assert.equal(pausedCfg.dealDesk?.enabled, false);
  assert.equal(isDefaultAiConfig(pausedCfg), false);
});

test("computeInboxNotificationDelta notifies only on positive delta with granted permission and avoids initial baseline spam", () => {
  const initial = computeInboxNotificationDelta({
    currentCount: 3,
    lastSeenCount: null,
    alertsEnabled: true,
    permission: "granted",
  });
  assert.equal(initial.shouldNotify, false);
  assert.equal(initial.nextSeenCount, 3);

  const unchanged = computeInboxNotificationDelta({
    currentCount: 3,
    lastSeenCount: 3,
    alertsEnabled: true,
    permission: "granted",
  });
  assert.equal(unchanged.shouldNotify, false);

  const incoming = computeInboxNotificationDelta({
    currentCount: 5,
    lastSeenCount: 3,
    alertsEnabled: true,
    permission: "granted",
  });
  assert.equal(incoming.shouldNotify, true);
  assert.equal(incoming.delta, 2);
  assert.equal(incoming.nextSeenCount, 5);

  const blocked = computeInboxNotificationDelta({
    currentCount: 6,
    lastSeenCount: 5,
    alertsEnabled: true,
    permission: "denied",
  });
  assert.equal(blocked.shouldNotify, false);
});
