import test from "node:test";
import assert from "node:assert/strict";
import { padHex, toHex } from "viem";
import {
  ERC20_TRANSFER_TOPIC,
  X402_BASE_CHAIN_ID,
  X402_BASE_USDC_ADDRESS,
  X402ReplayGuard,
  buildX402Challenge,
  extractX402PaymentTxHash,
  normalizeX402PriceUsdc,
  usdcToAtomicUnits,
  verifyBaseUsdcPaymentReceipt,
  type TransactionReceiptLike,
} from "../index.ts";

const OWNER = "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9" as const;
const VISITOR = "0xd963e34eA9Ad3b589E6bAFe03F3FC659dd7972d1" as const;
const OTHER = "0x000000000000000000000000000000000000bEEF" as const;
const FAKE_TOKEN = "0x000000000000000000000000000000000000dEaD" as const;
const VALID_TX =
  "0x1111111111111111111111111111111111111111111111111111111111111111" as const;

function makeUsdcTransferLog(
  from: `0x${string}`,
  to: `0x${string}`,
  amountAtomic: bigint,
  tokenAddress: string = X402_BASE_USDC_ADDRESS
) {
  return {
    address: tokenAddress,
    topics: [
      ERC20_TRANSFER_TOPIC,
      padHex(from, { size: 32 }),
      padHex(to, { size: 32 }),
    ],
    data: toHex(amountAtomic, { size: 32 }),
  };
}

test("buildX402Challenge encodes Base 8453, canonical Base USDC, and 6-decimal atomic units", () => {
  assert.equal(normalizeX402PriceUsdc("$0.25"), "0.25");
  assert.equal(normalizeX402PriceUsdc("2"), "2.00");
  assert.equal(normalizeX402PriceUsdc("-5"), undefined);
  assert.equal(normalizeX402PriceUsdc("0"), undefined);
  assert.equal(normalizeX402PriceUsdc("99999"), undefined);

  assert.equal(usdcToAtomicUnits("0.25"), 250_000n);
  assert.equal(usdcToAtomicUnits("1.50"), 1_500_000n);

  const challenge = buildX402Challenge({
    recipient: OWNER,
    amountUsdc: "0.25",
    resource: "https://basetree.online/api/ai/chat?name=jesse.base.eth",
    description: "Unlock /audit",
    skillId: "s-1",
    skillCommand: "/audit",
    skillLabel: "Audit Review",
    basename: "jesse.base.eth",
  });

  assert.equal(challenge.x402Version, 1);
  assert.equal(challenge.accepts[0].chainId, X402_BASE_CHAIN_ID);
  assert.equal(challenge.accepts[0].asset, X402_BASE_USDC_ADDRESS);
  assert.equal(challenge.accepts[0].maxAmountRequired, "250000");
  assert.equal(challenge.accepts[0].payTo, OWNER);
  assert.equal(challenge.accepts[0].extra.decimals, 6);
});

test("extractX402PaymentTxHash supports body field, raw X-PAYMENT header, and base64 JSON header", () => {
  assert.equal(
    extractX402PaymentTxHash({}, { paymentTxHash: VALID_TX }),
    VALID_TX
  );
  assert.equal(
    extractX402PaymentTxHash({ "x-payment": VALID_TX }, {}),
    VALID_TX
  );
  const b64 = Buffer.from(JSON.stringify({ txHash: VALID_TX })).toString("base64");
  assert.equal(extractX402PaymentTxHash({ "x-payment": b64 }, {}), VALID_TX);
  assert.equal(extractX402PaymentTxHash({ "x-payment": "not-a-hash" }, {}), null);
});

test("verifyBaseUsdcPaymentReceipt accepts valid Base USDC transfer and blocks replay", async () => {
  const guard = new X402ReplayGuard();
  const receipt: TransactionReceiptLike = {
    status: "success",
    from: VISITOR,
    logs: [makeUsdcTransferLog(VISITOR, OWNER, 500_000n)],
  };

  const first = await verifyBaseUsdcPaymentReceipt(
    {
      txHash: VALID_TX,
      expectedRecipient: OWNER,
      minAmountUsdc: "0.50",
    },
    { getReceipt: async () => receipt, replayGuard: guard }
  );
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.equal(first.amountUsdc, "0.50");
    assert.equal(first.amountAtomic, "500000");
    assert.equal(first.recipient.toLowerCase(), OWNER.toLowerCase());
    assert.equal(first.payer?.toLowerCase(), VISITOR.toLowerCase());
  }

  // Replaying exact same txHash MUST fail closed
  const replay = await verifyBaseUsdcPaymentReceipt(
    {
      txHash: VALID_TX,
      expectedRecipient: OWNER,
      minAmountUsdc: "0.50",
    },
    { getReceipt: async () => receipt, replayGuard: guard }
  );
  assert.equal(replay.ok, false);
  if (!replay.ok) assert.equal(replay.code, "REPLAYED_TX");
});

test("verifyBaseUsdcPaymentReceipt rejects fake token, wrong recipient, underpayment, and reverted tx", async () => {
  const guard = new X402ReplayGuard();

  const fakeToken = await verifyBaseUsdcPaymentReceipt(
    { txHash: VALID_TX, expectedRecipient: OWNER, minAmountUsdc: "0.50" },
    {
      replayGuard: guard,
      getReceipt: async () => ({
        status: "success",
        logs: [makeUsdcTransferLog(VISITOR, OWNER, 1_000_000n, FAKE_TOKEN)],
      }),
    }
  );
  assert.equal(fakeToken.ok, false);
  if (!fakeToken.ok) assert.equal(fakeToken.code, "NO_MATCHING_TRANSFER");

  const wrongRecipient = await verifyBaseUsdcPaymentReceipt(
    { txHash: VALID_TX, expectedRecipient: OWNER, minAmountUsdc: "0.50" },
    {
      replayGuard: guard,
      getReceipt: async () => ({
        status: "success",
        logs: [makeUsdcTransferLog(VISITOR, OTHER, 1_000_000n)],
      }),
    }
  );
  assert.equal(wrongRecipient.ok, false);
  if (!wrongRecipient.ok) assert.equal(wrongRecipient.code, "NO_MATCHING_TRANSFER");

  const underpaid = await verifyBaseUsdcPaymentReceipt(
    { txHash: VALID_TX, expectedRecipient: OWNER, minAmountUsdc: "0.50" },
    {
      replayGuard: guard,
      getReceipt: async () => ({
        status: "success",
        logs: [makeUsdcTransferLog(VISITOR, OWNER, 490_000n)],
      }),
    }
  );
  assert.equal(underpaid.ok, false);
  if (!underpaid.ok) assert.equal(underpaid.code, "UNDERPAID");

  const reverted = await verifyBaseUsdcPaymentReceipt(
    { txHash: VALID_TX, expectedRecipient: OWNER, minAmountUsdc: "0.50" },
    {
      replayGuard: guard,
      getReceipt: async () => ({
        status: "reverted",
        logs: [makeUsdcTransferLog(VISITOR, OWNER, 1_000_000n)],
      }),
    }
  );
  assert.equal(reverted.ok, false);
  if (!reverted.ok) assert.equal(reverted.code, "TX_REVERTED");
});
