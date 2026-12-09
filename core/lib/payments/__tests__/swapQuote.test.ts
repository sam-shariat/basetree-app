import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SWAP_SLIPPAGE,
  MAX_SWAP_SLIPPAGE,
  MIN_SWAP_SLIPPAGE,
  NATIVE_TOKEN_ADDRESS,
  clampSlippage,
  fetchSwapToPayQuote,
  normalizeSwapQuoteInput,
  validateAndFormatLifiQuote,
} from "../swapQuote.ts";

const SENDER = "0xd963e34eA9Ad3b589E6bAFe03F3FC659dd7972d1" as const;
const RECIPIENT = "0x2211d1D0020DAEA8039E46Cf1367962070d77DA9" as const;
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;
const LIFI_DIAMOND = "0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE" as const;

test("clampSlippage enforces default 0.5% and strict [0.1%, 3.0%] bounds", () => {
  assert.equal(clampSlippage(undefined), DEFAULT_SWAP_SLIPPAGE);
  assert.equal(clampSlippage(0), DEFAULT_SWAP_SLIPPAGE);
  assert.equal(clampSlippage(0.0001), MIN_SWAP_SLIPPAGE);
  assert.equal(clampSlippage(0.01), 0.01);
  assert.equal(clampSlippage(2), 0.02); // percentage form normalized
  assert.equal(clampSlippage(0.15), MAX_SWAP_SLIPPAGE);
  assert.equal(clampSlippage(10), MAX_SWAP_SLIPPAGE);
});

test("normalizeSwapQuoteInput validates chains, addresses, identical pairs, and amounts", () => {
  const valid = normalizeSwapQuoteInput({
    fromChain: "arbitrum",
    toChain: "base",
    fromToken: "native",
    toToken: BASE_USDC,
    amount: "25",
    amountMode: "to",
    fromAddress: SENDER,
    toAddress: RECIPIENT,
    slippage: 0.05,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.params.fromChainId, 42161);
    assert.equal(valid.params.toChainId, 8453);
    assert.equal(valid.params.fromTokenAddress, NATIVE_TOKEN_ADDRESS);
    assert.equal(valid.params.slippage, MAX_SWAP_SLIPPAGE);
  }

  const sameToken = normalizeSwapQuoteInput({
    fromChain: 8453,
    toChain: 8453,
    fromToken: BASE_USDC,
    toToken: BASE_USDC,
    amount: "10",
    fromAddress: SENDER,
    toAddress: RECIPIENT,
  });
  assert.equal(sameToken.ok, false);
  if (!sameToken.ok) assert.equal(sameToken.code, "INVALID_PARAMS");

  const unsupported = normalizeSwapQuoteInput({
    fromChain: "solana",
    toChain: "base",
    fromToken: "native",
    toToken: BASE_USDC,
    amount: "10",
    fromAddress: SENDER,
    toAddress: RECIPIENT,
  });
  assert.equal(unsupported.ok, false);
  if (!unsupported.ok) assert.equal(unsupported.code, "UNSUPPORTED_CHAIN");

  const badRecipient = normalizeSwapQuoteInput({
    fromChain: "base",
    toChain: "base",
    fromToken: "native",
    toToken: BASE_USDC,
    amount: "10",
    fromAddress: SENDER,
    toAddress: "0xinvalid",
  });
  assert.equal(badRecipient.ok, false);
});

test("validateAndFormatLifiQuote approves verified LI.FI Diamond and rejects untrusted router or mismatched recipient", () => {
  const sampleRaw = {
    tool: "paraswap",
    toolDetails: { name: "ParaSwap" },
    action: {
      fromAmount: "7000000000000000",
      toAddress: RECIPIENT,
      fromToken: {
        address: NATIVE_TOKEN_ADDRESS,
        symbol: "ETH",
        name: "Ethereum",
        decimals: 18,
      },
      toToken: {
        address: BASE_USDC,
        symbol: "USDC",
        name: "USD Coin",
        decimals: 6,
      },
    },
    estimate: {
      toAmount: "10050000",
      toAmountMin: "10000000",
      fromAmountUSD: "10.08",
      toAmountUSD: "10.05",
      executionDuration: 2,
      approvalAddress: LIFI_DIAMOND,
      gasCosts: [{ amountUSD: "0.004" }],
    },
    transactionRequest: {
      to: LIFI_DIAMOND,
      data: "0xdeadbeef",
      value: "0x18de76816d8000",
      chainId: 8453,
    },
  };

  const okRes = validateAndFormatLifiQuote(
    sampleRaw,
    {
      fromAddress: SENDER,
      toAddress: RECIPIENT,
      fromChainId: 8453,
      toChainId: 8453,
      slippage: 0.005,
    },
    1_700_000_000_000
  );
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.transactionRequest.to, LIFI_DIAMOND);
    assert.equal(okRes.toAddress, RECIPIENT);
    assert.equal(okRes.gasCostUSD, "<$0.01");
    assert.ok(okRes.expiresAt > 1_700_000_000_000);
  }

  // Untrusted router must fail closed
  const badRouter = validateAndFormatLifiQuote(
    {
      ...sampleRaw,
      transactionRequest: {
        ...sampleRaw.transactionRequest,
        to: "0x000000000000000000000000000000000000dEaD",
      },
    },
    {
      fromAddress: SENDER,
      toAddress: RECIPIENT,
      fromChainId: 8453,
      toChainId: 8453,
      slippage: 0.005,
    }
  );
  assert.equal(badRouter.ok, false);
  if (!badRouter.ok) assert.equal(badRouter.code, "UNTRUSTED_ROUTER");

  // Recipient mismatch must fail closed
  const badRecipient = validateAndFormatLifiQuote(
    {
      ...sampleRaw,
      action: {
        ...sampleRaw.action,
        toAddress: "0x000000000000000000000000000000000000bEEF",
      },
    },
    {
      fromAddress: SENDER,
      toAddress: RECIPIENT,
      fromChainId: 8453,
      toChainId: 8453,
      slippage: 0.005,
    }
  );
  assert.equal(badRecipient.ok, false);
  if (!badRecipient.ok) assert.equal(badRecipient.code, "RECIPIENT_MISMATCH");
});

test("fetchSwapToPayQuote handles upstream LI.FI errors gracefully", async () => {
  const failingFetch = (async () =>
    new Response(JSON.stringify({ message: "No available quotes for requested transfer" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    })) as unknown as typeof fetch;

  const res = await fetchSwapToPayQuote(
    {
      fromChain: "base",
      toChain: "base",
      fromToken: "native",
      toToken: BASE_USDC,
      fromTokenDecimals: 18,
      toTokenDecimals: 6,
      amount: "10",
      amountMode: "from",
      fromAddress: SENDER,
      toAddress: RECIPIENT,
    },
    failingFetch
  );
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.code, "NO_ROUTE");
    assert.match(res.error, /No available quotes/i);
  }
});
