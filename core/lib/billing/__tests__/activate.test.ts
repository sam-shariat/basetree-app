import test from "node:test";
import assert from "node:assert/strict";
import { padHex, toHex } from "viem";
import {
  ERC20_TRANSFER_TOPIC,
  X402_BASE_USDC_ADDRESS,
} from "../../x402/index.ts";
import { PRO_MONTHLY_CHAT_LIMIT } from "../plans.ts";
import {
  activateProSubscription,
  createMemoryBillingStore,
  getBasenameBillingStatus,
} from "../usage.ts";

const TREASURY = "0x046fC1185e45224325f3191140fd236462574C07" as const;
const SUBSCRIBER = "0xd963e34eA9Ad3b589E6bAFe03F3FC659dd7972d1" as const;
const WRONG_DEST = "0x000000000000000000000000000000000000bEEF" as const;
const FAKE_USDC = "0x000000000000000000000000000000000000dEaD" as const;
const TX_MONTHLY =
  "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as const;
const TX_ANNUAL =
  "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" as const;
const TX_BAD =
  "0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc" as const;

function makeTransferLog(
  from: `0x${string}`,
  to: `0x${string}`,
  atomic: bigint,
  token: string = X402_BASE_USDC_ADDRESS
) {
  return {
    address: token,
    topics: [
      ERC20_TRANSFER_TOPIC,
      padHex(from, { size: 32 }),
      padHex(to, { size: 32 }),
    ],
    data: toHex(atomic, { size: 32 }),
  };
}

test("activateProSubscription unlocks Pro on valid 9 USDC monthly & extends on 79 USDC annual, and blocks tx replay", async () => {
  const store = createMemoryBillingStore();
  const now = Date.UTC(2026, 11, 9, 12, 0, 0);

  const monthlyRes = await activateProSubscription(
    { basename: "0xsamy.base.eth", plan: "monthly", txHash: TX_MONTHLY },
    {
      store,
      treasuryAddress: TREASURY,
      nowMs: now,
      getReceipt: async () => ({
        status: "success",
        from: SUBSCRIBER,
        logs: [makeTransferLog(SUBSCRIBER, TREASURY, 9_000_000n)],
      }),
    }
  );

  assert.equal(monthlyRes.ok, true);
  if (monthlyRes.ok) {
    assert.equal(monthlyRes.status.plan, "pro");
    assert.equal(monthlyRes.status.isPro, true);
    assert.equal(monthlyRes.status.chatLimit, PRO_MONTHLY_CHAT_LIMIT);
    assert.equal(monthlyRes.subscription.amountUsdc, "9.00");
  }

  // Replaying same txHash MUST fail closed
  const replay = await activateProSubscription(
    { basename: "other.base.eth", plan: "monthly", txHash: TX_MONTHLY },
    {
      store,
      treasuryAddress: TREASURY,
      nowMs: now,
      getReceipt: async () => ({
        status: "success",
        from: SUBSCRIBER,
        logs: [makeTransferLog(SUBSCRIBER, TREASURY, 9_000_000n)],
      }),
    }
  );
  assert.equal(replay.ok, false);
  if (!replay.ok) assert.equal(replay.code, "REPLAYED_TX");

  // Early annual upgrade stacks 365 days on top of existing expiry
  const annualRes = await activateProSubscription(
    { basename: "0xsamy.base.eth", plan: "annual", txHash: TX_ANNUAL },
    {
      store,
      treasuryAddress: TREASURY,
      nowMs: now + 1000,
      getReceipt: async () => ({
        status: "success",
        from: SUBSCRIBER,
        logs: [makeTransferLog(SUBSCRIBER, TREASURY, 79_000_000n)],
      }),
    }
  );
  assert.equal(annualRes.ok, true);
  if (annualRes.ok && monthlyRes.ok) {
    assert.equal(
      annualRes.subscription.expiresAt,
      monthlyRes.subscription.expiresAt + 365 * 24 * 60 * 60 * 1000
    );
  }

  // Expired subscription cleanly reverts back to free
  const afterExpiry = await getBasenameBillingStatus(
    "0xsamy.base.eth",
    store,
    now + 400 * 24 * 60 * 60 * 1000
  );
  assert.equal(afterExpiry.plan, "free");
  assert.equal(afterExpiry.isPro, false);
});

test("activateProSubscription fails closed on underpayment, wrong token, wrong recipient, and reverted tx", async () => {
  const store = createMemoryBillingStore();

  const underpaid = await activateProSubscription(
    { basename: "0xsamy.base.eth", plan: "monthly", txHash: TX_BAD },
    {
      store,
      treasuryAddress: TREASURY,
      getReceipt: async () => ({
        status: "success",
        logs: [makeTransferLog(SUBSCRIBER, TREASURY, 8_500_000n)],
      }),
    }
  );
  assert.equal(underpaid.ok, false);
  if (!underpaid.ok) assert.equal(underpaid.code, "VERIFICATION_FAILED");

  const wrongToken = await activateProSubscription(
    { basename: "0xsamy.base.eth", plan: "monthly", txHash: TX_BAD },
    {
      store,
      treasuryAddress: TREASURY,
      getReceipt: async () => ({
        status: "success",
        logs: [makeTransferLog(SUBSCRIBER, TREASURY, 9_000_000n, FAKE_USDC)],
      }),
    }
  );
  assert.equal(wrongToken.ok, false);

  const wrongRecipient = await activateProSubscription(
    { basename: "0xsamy.base.eth", plan: "monthly", txHash: TX_BAD },
    {
      store,
      treasuryAddress: TREASURY,
      getReceipt: async () => ({
        status: "success",
        logs: [makeTransferLog(SUBSCRIBER, WRONG_DEST, 9_000_000n)],
      }),
    }
  );
  assert.equal(wrongRecipient.ok, false);

  const reverted = await activateProSubscription(
    { basename: "0xsamy.base.eth", plan: "monthly", txHash: TX_BAD },
    {
      store,
      treasuryAddress: TREASURY,
      getReceipt: async () => ({
        status: "reverted",
        logs: [makeTransferLog(SUBSCRIBER, TREASURY, 9_000_000n)],
      }),
    }
  );
  assert.equal(reverted.ok, false);
});
