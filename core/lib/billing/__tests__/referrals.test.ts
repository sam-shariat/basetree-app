import test from "node:test";
import assert from "node:assert/strict";
import type { Hex } from "viem";
import {
  checkAndConsumeChatQuota,
  checkAndConsumeCopilotQuota,
  createMemoryBillingStore,
  getBasenameBillingStatus,
} from "../usage.ts";
import {
  claimReferralReward,
  getReferralStatus,
  REFERRER_REWARD_CREDITS,
  REFERRED_REWARD_CREDITS,
  TIER_3_REFERRAL_BONUS,
  TIER_5_REFERRAL_BONUS,
  FREE_MAX_BONUS_CREDITS,
} from "../referrals.ts";

const ALICE_OWNER = "0x1111111111111111111111111111111111111111";
const BOB_WALLET = "0x2222222222222222222222222222222222222222";
const makeTxHash = (n: number): Hex =>
  `0x${n.toString(16).padStart(64, "a")}` as Hex;
const makeWallet = (n: number): string =>
  `0x${(n + 10).toString(16).padStart(40, "0")}`;

test("claimReferralReward rejects invalid params, self-referrals, invalid ownership, and unverified txs", async () => {
  const store = createMemoryBillingStore();
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
  const txHash = makeTxHash(1);

  // Invalid params: bad basename, wallet, or txHash
  const badName = await claimReferralReward(
    {
      referrerBasename: "bad name!",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    { store, nowMs }
  );
  assert.equal(badName.ok, false);
  if (!badName.ok) assert.equal(badName.code, "INVALID_PARAMS");

  const badWallet = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: "not-an-address",
      txHash,
    },
    { store, nowMs }
  );
  assert.equal(badWallet.ok, false);
  if (!badWallet.ok) assert.equal(badWallet.code, "INVALID_PARAMS");

  const badTx = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash: "0x1234",
    },
    { store, nowMs }
  );
  assert.equal(badTx.ok, false);
  if (!badTx.ok) assert.equal(badTx.code, "INVALID_PARAMS");

  // Self-referral: same basename (including normalization)
  const sameBasename = await claimReferralReward(
    {
      referrerBasename: "Alice",
      referredBasename: "alice.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    { store, nowMs }
  );
  assert.equal(sameBasename.ok, false);
  if (!sameBasename.ok) assert.equal(sameBasename.code, "SELF_REFERRAL");

  // Invalid ownership: canManageReferred = false or null/invalid referrerOwner
  const cannotManage = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: false,
        referrerOwner: ALICE_OWNER,
      }),
    }
  );
  assert.equal(cannotManage.ok, false);
  if (!cannotManage.ok) assert.equal(cannotManage.code, "OWNERSHIP_INVALID");

  const missingReferrerOwner = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: null,
      }),
    }
  );
  assert.equal(missingReferrerOwner.ok, false);
  if (!missingReferrerOwner.ok)
    assert.equal(missingReferrerOwner.code, "OWNERSHIP_INVALID");

  // Self-referral: referrerOwner.toLowerCase() === referredWallet.toLowerCase()
  const sameOwnerWallet = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET.toLowerCase(),
      txHash,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: BOB_WALLET.toUpperCase().replace("0X", "0x"),
      }),
    }
  );
  assert.equal(sameOwnerWallet.ok, false);
  if (!sameOwnerWallet.ok) assert.equal(sameOwnerWallet.code, "SELF_REFERRAL");

  // Failed or null Base tx receipt -> TX_NOT_VERIFIED
  const nullReceipt = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => null,
    }
  );
  assert.equal(nullReceipt.ok, false);
  if (!nullReceipt.ok) assert.equal(nullReceipt.code, "TX_NOT_VERIFIED");

  const revertedReceipt = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "reverted" }),
    }
  );
  assert.equal(revertedReceipt.ok, false);
  if (!revertedReceipt.ok)
    assert.equal(revertedReceipt.code, "TX_NOT_VERIFIED");
});

test("valid referral claim awards +50 to referrer and +30 to referred and updates getReferralStatus", async () => {
  const store = createMemoryBillingStore();
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
  const txHash = makeTxHash(2);

  const res = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "success" }),
    }
  );

  assert.deepEqual(res, {
    ok: true,
    referrerBasename: "alice.base.eth",
    referredBasename: "bob.base.eth",
    referrerCreditsAwarded: 50,
    referredCreditsAwarded: 30,
    tierBonusAwarded: 0,
    qualifiedCount: 1,
  });
  assert.equal(REFERRER_REWARD_CREDITS, 50);
  assert.equal(REFERRED_REWARD_CREDITS, 30);

  const aliceRef = await getReferralStatus("alice.base.eth", store, nowMs);
  assert.equal(aliceRef.basename, "alice.base.eth");
  assert.equal(aliceRef.bonusCredits, 50);
  assert.equal(aliceRef.qualifiedCount, 1);
  assert.equal(aliceRef.totalEarned, 50);
  assert.equal(aliceRef.totalUsed, 0);
  assert.equal(aliceRef.nextTierTarget, 3);
  assert.equal(aliceRef.nextTierReward, TIER_3_REFERRAL_BONUS);

  const bobRef = await getReferralStatus("bob.base.eth", store, nowMs);
  assert.equal(bobRef.basename, "bob.base.eth");
  assert.equal(bobRef.bonusCredits, 30);
  assert.equal(bobRef.qualifiedCount, 0);

  const aliceBilling = await getBasenameBillingStatus("alice.base.eth", store, nowMs);
  assert.equal(aliceBilling.bonusCredits, 50);
  assert.equal(aliceBilling.totalRemainingMessages, 30 + 50);
});

test("referral claim blocks replayed txHash and duplicate referred wallet or basename", async () => {
  const store = createMemoryBillingStore();
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
  const tx1 = makeTxHash(10);

  const first = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: BOB_WALLET,
      txHash: tx1,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "success" }),
    }
  );
  assert.equal(first.ok, true);

  // Replay exact same txHash (different basename & wallet) -> REPLAYED_TX
  const replay = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "charlie.base.eth",
      referredWallet: makeWallet(99),
      txHash: `0x${tx1.slice(2).toUpperCase()}`,
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "success" }),
    }
  );
  assert.equal(replay.ok, false);
  if (!replay.ok) assert.equal(replay.code, "REPLAYED_TX");

  // Same referredWallet with different basename and fresh txHash -> ALREADY_CLAIMED
  const sameWallet = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob2.base.eth",
      referredWallet: BOB_WALLET,
      txHash: makeTxHash(11),
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "success" }),
    }
  );
  assert.equal(sameWallet.ok, false);
  if (!sameWallet.ok) assert.equal(sameWallet.code, "ALREADY_CLAIMED");

  // Same referredBasename with different wallet and fresh txHash -> ALREADY_CLAIMED
  const sameBasename = await claimReferralReward(
    {
      referrerBasename: "alice.base.eth",
      referredBasename: "bob.base.eth",
      referredWallet: makeWallet(100),
      txHash: makeTxHash(12),
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "success" }),
    }
  );
  assert.equal(sameBasename.ok, false);
  if (!sameBasename.ok) assert.equal(sameBasename.code, "ALREADY_CLAIMED");
});

test("tier bonuses award +100 at 3rd, +300 at 5th, and Free tier respects FREE_MAX_BONUS_CREDITS (1000)", async () => {
  assert.equal(TIER_3_REFERRAL_BONUS, 100);
  assert.equal(TIER_5_REFERRAL_BONUS, 300);
  assert.equal(FREE_MAX_BONUS_CREDITS, 1000);

  const store = createMemoryBillingStore();
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);

  const claimNth = (n: number, referrer = "alice.base.eth") =>
    claimReferralReward(
      {
        referrerBasename: referrer,
        referredBasename: `user${n}.base.eth`,
        referredWallet: makeWallet(n),
        txHash: makeTxHash(100 + n),
      },
      {
        store,
        nowMs,
        resolveOwners: async () => ({
          canManageReferred: true,
          referrerOwner: ALICE_OWNER,
        }),
        getReceipt: async () => ({ status: "success" }),
      }
    );

  // 1st and 2nd referrals: +50 each
  const r1 = await claimNth(1);
  assert.equal(r1.ok && r1.tierBonusAwarded, 0);
  assert.equal(r1.ok && r1.referrerCreditsAwarded, 50);

  const r2 = await claimNth(2);
  assert.equal(r2.ok && r2.tierBonusAwarded, 0);
  assert.equal(r2.ok && r2.referrerCreditsAwarded, 50);

  // 3rd referral: +50 + 100 = +150 (total 250)
  const r3 = await claimNth(3);
  assert.equal(r3.ok, true);
  if (r3.ok) {
    assert.equal(r3.qualifiedCount, 3);
    assert.equal(r3.tierBonusAwarded, TIER_3_REFERRAL_BONUS);
    assert.equal(r3.referrerCreditsAwarded, 150);
  }
  const statusAfter3 = await getReferralStatus("alice.base.eth", store, nowMs);
  assert.equal(statusAfter3.nextTierTarget, 5);
  assert.equal(statusAfter3.nextTierReward, TIER_5_REFERRAL_BONUS);

  // 4th referral: +50 (total 300)
  const r4 = await claimNth(4);
  assert.equal(r4.ok && r4.tierBonusAwarded, 0);
  assert.equal(r4.ok && r4.referrerCreditsAwarded, 50);

  // 5th referral: +50 + 300 = +350 (total 650)
  const r5 = await claimNth(5);
  assert.equal(r5.ok, true);
  if (r5.ok) {
    assert.equal(r5.qualifiedCount, 5);
    assert.equal(r5.tierBonusAwarded, TIER_5_REFERRAL_BONUS);
    assert.equal(r5.referrerCreditsAwarded, 350);
  }

  const statusAfter5 = await getReferralStatus("alice.base.eth", store, nowMs);
  assert.equal(statusAfter5.bonusCredits, 650);
  assert.equal(statusAfter5.totalEarned, 650);
  assert.equal(statusAfter5.qualifiedCount, 5);

  // Continue claiming until Free tier reaches FREE_MAX_BONUS_CREDITS (1000):
  // 6..12 = 7 more referrals * 50 = 350 -> 650 + 350 = 1000
  for (let i = 6; i <= 12; i++) {
    const r = await claimNth(i);
    assert.equal(r.ok && r.referrerCreditsAwarded, 50);
  }
  const atCap = await getReferralStatus("alice.base.eth", store, nowMs);
  assert.equal(atCap.bonusCredits, FREE_MAX_BONUS_CREDITS);

  // 13th referral awards 0 additional credits to Free tier referrer (referred still gets +30)
  const r13 = await claimNth(13);
  assert.equal(r13.ok, true);
  if (r13.ok) {
    assert.equal(r13.referrerCreditsAwarded, 0);
    assert.equal(r13.referredCreditsAwarded, 30);
    assert.equal(r13.qualifiedCount, 13);
  }
  const stillCapped = await getReferralStatus("alice.base.eth", store, nowMs);
  assert.equal(stillCapped.bonusCredits, FREE_MAX_BONUS_CREDITS);
  assert.equal(stillCapped.totalEarned, FREE_MAX_BONUS_CREDITS);

  // Partial cap clamping: Free referrer at 980 credits only receives +20 on next referral
  await store.incrementCounterBy("credits:capped.base.eth", 980, true);
  const partialCap = await claimReferralReward(
    {
      referrerBasename: "capped.base.eth",
      referredBasename: "partialuser.base.eth",
      referredWallet: makeWallet(200),
      txHash: makeTxHash(200),
    },
    {
      store,
      nowMs,
      resolveOwners: async () => ({
        canManageReferred: true,
        referrerOwner: ALICE_OWNER,
      }),
      getReceipt: async () => ({ status: "success" }),
    }
  );
  assert.equal(partialCap.ok, true);
  if (partialCap.ok) {
    assert.equal(partialCap.referrerCreditsAwarded, 20);
  }
  const cappedStatus = await getReferralStatus("capped.base.eth", store, nowMs);
  assert.equal(cappedStatus.bonusCredits, FREE_MAX_BONUS_CREDITS);
});

test("quota drawdown consumes 30 monthly messages first, then bonusCredits, then fails closed without negatives", async () => {
  const store = createMemoryBillingStore();
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
  const basename = "alice.base.eth";

  // Seed 3 bonus credits
  await store.incrementCounterBy(`credits:${basename}`, 3, true);

  // First 30 messages consume monthly allowance without touching bonusCredits
  for (let i = 1; i <= 30; i++) {
    const res = await checkAndConsumeChatQuota(basename, store, nowMs);
    assert.equal(res.allowed, true);
    assert.equal(res.usedBonusCredit, false);
    assert.equal(res.status.chatUsed, i);
    assert.equal(res.status.chatRemaining, 30 - i);
    assert.equal(res.status.bonusCredits, 3);
    assert.equal(res.status.totalRemainingMessages, 30 - i + 3);
  }

  // Copilot quota remains independent and does not draw down bonusCredits
  for (let c = 1; c <= 3; c++) {
    const copilotRes = await checkAndConsumeCopilotQuota(basename, store, nowMs);
    assert.equal(copilotRes.allowed, true);
    assert.equal(copilotRes.status.copilotUsed, c);
  }
  const copilotBlocked = await checkAndConsumeCopilotQuota(basename, store, nowMs);
  assert.equal(copilotBlocked.allowed, false);

  // Messages 31..33 draw down bonusCredits (3 -> 2 -> 1 -> 0)
  for (let b = 2; b >= 0; b--) {
    const res = await checkAndConsumeChatQuota(basename, store, nowMs);
    assert.equal(res.allowed, true);
    assert.equal(res.usedBonusCredit, true);
    assert.equal(res.status.chatUsed, 30);
    assert.equal(res.status.chatRemaining, 0);
    assert.equal(res.status.bonusCredits, b);
    assert.equal(res.status.totalRemainingMessages, b);
  }

  // Message 34 fails closed without going negative
  const blocked = await checkAndConsumeChatQuota(basename, store, nowMs);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.usedBonusCredit, false);
  assert.equal(blocked.status.chatUsed, 30);
  assert.equal(blocked.status.bonusCredits, 0);
  assert.equal(blocked.status.totalRemainingMessages, 0);

  const rawChatCounter = await store.getCounter(`chat:${basename}:2026-12`);
  const rawCreditsCounter = await store.getCounter(`credits:${basename}`);
  assert.equal(rawChatCounter, 30);
  assert.equal(rawCreditsCounter, 0);

  const finalStatus = await getBasenameBillingStatus(basename, store, nowMs);
  assert.equal(finalStatus.referrals?.totalUsed, 3);
});

test("Promise.all concurrent calls around boundary 30 never exceed monthly allowance + bonusCredits", async () => {
  const store = createMemoryBillingStore();
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
  const basename = "concurrent.base.eth";

  // Consume 27 of 30 monthly messages, and add 2 bonus credits -> 5 total remaining (3 monthly + 2 bonus)
  for (let i = 0; i < 27; i++) {
    const res = await checkAndConsumeChatQuota(basename, store, nowMs);
    assert.equal(res.allowed, true);
  }
  await store.incrementCounterBy(`credits:${basename}`, 2, true);

  // Fire 15 concurrent requests around the boundary
  const results = await Promise.all(
    Array.from({ length: 15 }, () =>
      checkAndConsumeChatQuota(basename, store, nowMs)
    )
  );

  const allowedResults = results.filter((r) => r.allowed);
  const blockedResults = results.filter((r) => !r.allowed);
  const monthlyAllowed = allowedResults.filter((r) => r.usedBonusCredit === false);
  const bonusAllowed = allowedResults.filter((r) => r.usedBonusCredit === true);

  assert.equal(allowedResults.length, 5);
  assert.equal(monthlyAllowed.length, 3);
  assert.equal(bonusAllowed.length, 2);
  assert.equal(blockedResults.length, 10);

  // Underlying counters must never exceed 30 monthly or drop below 0 credits
  const rawChatCounter = await store.getCounter(`chat:${basename}:2026-12`);
  const rawCreditsCounter = await store.getCounter(`credits:${basename}`);
  assert.equal(rawChatCounter, 30);
  assert.equal(rawCreditsCounter, 0);

  const status = await getBasenameBillingStatus(basename, store, nowMs);
  assert.equal(status.chatRemaining, 0);
  assert.equal(status.bonusCredits, 0);
  assert.equal(status.totalRemainingMessages, 0);
});
