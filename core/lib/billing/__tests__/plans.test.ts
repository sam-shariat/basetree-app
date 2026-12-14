import { isShowcaseExemptBasename, monthlyQuotaMessage } from "../plans.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  BASENAME_REGISTRATION_MARKUP_BPS,
  DEFAULT_BASETREE_TREASURY,
  FREE_COPILOT_LIMIT,
  FREE_CUSTOM_SKILLS_LIMIT,
  FREE_CUSTOM_TOOLS_LIMIT,
  FREE_MONTHLY_CHAT_LIMIT,
  PRO_ANNUAL_USDC,
  PRO_MONTHLY_CHAT_LIMIT,
  PRO_MONTHLY_USDC,
  PRO_PLAN_OPTIONS,
  getPlanEntitlements,
} from "../plans.ts";
import {
  checkAndConsumeChatQuota,
  checkAndConsumeCopilotQuota,
  createMemoryBillingStore,
} from "../usage.ts";

test("Free tier enforces 30 monthly visitor messages, 3 copilot runs, 1 custom skill, and 0% Basename markup", () => {
  assert.equal(FREE_MONTHLY_CHAT_LIMIT, 30);
  assert.equal(FREE_COPILOT_LIMIT, 3);
  assert.equal(FREE_CUSTOM_SKILLS_LIMIT, 1);
  assert.equal(FREE_CUSTOM_TOOLS_LIMIT, 0);
  assert.equal(BASENAME_REGISTRATION_MARKUP_BPS, 0);

  const free = getPlanEntitlements("free");
  assert.equal(free.monthlyChatLimit, 30);
  assert.equal(free.copilotLimit, 3);
  assert.equal(free.customSkillsLimit, 1);
  assert.equal(free.customWebhooksEnabled, false);
  assert.equal(free.x402PlatformFeeBps, 0);
  assert.equal(free.basenameMarkupBps, 0);

  const pro = getPlanEntitlements("pro");
  assert.equal(pro.monthlyChatLimit, PRO_MONTHLY_CHAT_LIMIT);
  assert.ok(pro.monthlyChatLimit >= 2000);
  assert.equal(pro.customWebhooksEnabled, true);
  assert.equal(pro.x402PlatformFeeBps, 0);
  assert.equal(pro.basenameMarkupBps, 0);

  assert.equal(PRO_PLAN_OPTIONS.monthly.priceUsdc, PRO_MONTHLY_USDC);
  assert.equal(PRO_PLAN_OPTIONS.annual.priceUsdc, PRO_ANNUAL_USDC);
  assert.equal(
    DEFAULT_BASETREE_TREASURY,
    "0xFcB40C86f4C23fe9883f820B06c66a96a4b315A5"
  );
});

test("Free tier metering allows 30 visitor messages and blocks the 31st cleanly", async () => {
  const store = createMemoryBillingStore();
  const now = Date.UTC(2026, 11, 9, 12, 0, 0);

  for (let i = 1; i <= 30; i++) {
    const res = await checkAndConsumeChatQuota("0xsamy.base.eth", store, now);
    assert.equal(res.allowed, true);
    assert.equal(res.status.chatUsed, i);
    assert.equal(res.status.chatRemaining, 30 - i);
  }

  const blocked = await checkAndConsumeChatQuota("0xsamy.base.eth", store, now);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.status.chatUsed, 30);
  assert.equal(blocked.status.chatRemaining, 0);

  // Next month resets automatically
  const nextMonth = Date.UTC(2027, 0, 2, 12, 0, 0);
  const reset = await checkAndConsumeChatQuota("0xsamy.base.eth", store, nextMonth);
  assert.equal(reset.allowed, true);
  assert.equal(reset.status.chatUsed, 1);
});

test("Free tier Studio Copilot allows 3 runs and blocks the 4th", async () => {
  const store = createMemoryBillingStore();
  const now = Date.UTC(2026, 11, 9, 12, 0, 0);

  for (let i = 1; i <= 3; i++) {
    const res = await checkAndConsumeCopilotQuota("0xsamy", store, now);
    assert.equal(res.allowed, true);
    assert.equal(res.status.copilotUsed, i);
  }

  const blocked = await checkAndConsumeCopilotQuota("0xsamy.base.eth", store, now);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.status.copilotRemaining, 0);
});

test("quota messages match finite Free and Pro allowances without suggesting Pro upgrade to itself", () => {
  assert.match(monthlyQuotaMessage("owner.base.eth", "chat", 30, "free"), /30 AI messages/);
  assert.match(monthlyQuotaMessage("owner.base.eth", "studio", 500, "pro"), /500 Studio assistant requests/);
  assert.doesNotMatch(monthlyQuotaMessage("owner.base.eth", "studio", 500, "pro"), /upgrade|unlimited/i);
});

test("showcase exempt basenames bypass Free quota cap while normal profiles remain metered", () => {
  assert.equal(isShowcaseExemptBasename("basetree.base.eth"), true);
  assert.equal(isShowcaseExemptBasename("BaseTree"), true);
  assert.equal(isShowcaseExemptBasename("0xsamy.base.eth"), false);
});
