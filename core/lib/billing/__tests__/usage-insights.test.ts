import test from "node:test";
import assert from "node:assert/strict";
import {
  createMemoryBillingStore,
  getBasenameBillingStatus,
  recordBasenameInsightEvent,
} from "../usage.ts";

test("recordBasenameInsightEvent tracks aggregate Deal Desk & x402 counters without storing PII", async () => {
  const store = createMemoryBillingStore();
  const now = Date.UTC(2026, 11, 14, 12, 0, 0);

  await recordBasenameInsightEvent("0xsamy", "deal_desk_lead", store, now);
  await recordBasenameInsightEvent("0xsamy.base.eth", "deal_desk_lead", store, now);
  await recordBasenameInsightEvent("0xsamy.base.eth", "x402_unlock", store, now);

  const status = await getBasenameBillingStatus("0xsamy.base.eth", store, now);
  assert.deepEqual(status.insights, {
    dealDeskLeads: 2,
    x402Unlocks: 1,
  });
});
