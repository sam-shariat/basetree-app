import test from "node:test";
import assert from "node:assert/strict";
import {
  BASENAME_L2_RESOLVER,
  SECONDS_PER_YEAR,
  buildBasenameRegisterRequest,
  clampRegistrationYears,
  computeBridgeTopUpEth,
  computeBufferedRegistrationValue,
  formatEthPrice,
  normalizeBasenameLabel,
  pickBestFundingChain,
} from "../registrar.ts";

test("normalizeBasenameLabel strips suffixes, lowercases, and validates length/charset", () => {
  const ok1 = normalizeBasenameLabel("  MyBuilder.base.eth ");
  assert.equal(ok1.ok, true);
  assert.equal(ok1.label, "mybuilder");
  assert.equal(ok1.fullName, "mybuilder.base.eth");

  const ok2 = normalizeBasenameLabel("abc");
  assert.equal(ok2.ok, true);
  assert.equal(ok2.label, "abc");

  const ok3 = normalizeBasenameLabel("base-tree-01.bst");
  assert.equal(ok3.ok, true);
  assert.equal(ok3.label, "base-tree-01");

  assert.equal(normalizeBasenameLabel("ab").ok, false);
  assert.equal(normalizeBasenameLabel("").ok, false);
  assert.equal(normalizeBasenameLabel("-leading").ok, false);
  assert.equal(normalizeBasenameLabel("trailing-").ok, false);
  assert.equal(normalizeBasenameLabel("sub.domain.base.eth").ok, false);
  assert.equal(normalizeBasenameLabel("bad name!").ok, false);
});

test("clampRegistrationYears and computeBufferedRegistrationValue apply safe bounds", () => {
  assert.equal(clampRegistrationYears(0), 1);
  assert.equal(clampRegistrationYears(-3), 1);
  assert.equal(clampRegistrationYears("2"), 2);
  assert.equal(clampRegistrationYears(5), 5);
  assert.equal(clampRegistrationYears(99), 10);
  assert.equal(clampRegistrationYears("abc"), 1);

  assert.equal(computeBufferedRegistrationValue(10_000n, 200n), 10_200n);
  assert.equal(computeBufferedRegistrationValue(10_000n, 5000n), 11_000n); // capped at 10%
  assert.equal(computeBufferedRegistrationValue(0n), 0n);

  assert.equal(formatEthPrice(100_000_000_000_000n), "0.00010");
  assert.equal(formatEthPrice(50_000_000_000_000_000n), "0.0500");
});

test("buildBasenameRegisterRequest produces valid 9-field UpgradeableRegistrarController tuple", () => {
  const owner = "0xd963e34eA9Ad3b589E6bAFe03F3FC659dd7972d1";
  const reqWithProfile = buildBasenameRegisterRequest({
    label: "TestName.base.eth",
    owner,
    years: 2,
    setAsPrimary: true,
    initBaseTreeProfile: true,
  });

  assert.equal(reqWithProfile.name, "testname");
  assert.equal(reqWithProfile.owner, owner);
  assert.equal(reqWithProfile.duration, 2n * SECONDS_PER_YEAR);
  assert.equal(reqWithProfile.resolver, BASENAME_L2_RESOLVER);
  assert.equal(reqWithProfile.reverseRecord, true);
  assert.deepEqual(reqWithProfile.coinTypes, []);
  assert.equal(reqWithProfile.signatureExpiry, 0n);
  assert.equal(reqWithProfile.signature, "0x");
  assert.equal(reqWithProfile.data.length, 4);

  const reqMinimal = buildBasenameRegisterRequest({
    label: "testname",
    owner,
    years: 1,
    setAsPrimary: false,
    initBaseTreeProfile: false,
  });
  assert.equal(reqMinimal.reverseRecord, false);
  assert.equal(reqMinimal.data.length, 3);

  assert.throws(() =>
    buildBasenameRegisterRequest({ label: "ab", owner, years: 1 })
  );
  assert.throws(() =>
    buildBasenameRegisterRequest({ label: "validname", owner: "not-an-address", years: 1 })
  );
});

test("computeBridgeTopUpEth and pickBestFundingChain choose cheapest funded chain and safe top-up", () => {
  // Small registration cost floors to 0.0010 ETH for reliable L2 bridge routing
  assert.equal(
    computeBridgeTopUpEth({
      requiredWei: 100_000_000_000_000n, // 0.0001 ETH
      currentBaseEthWei: 0n,
    }),
    "0.0010"
  );

  // Larger 4-char registration cost calculates shortfall + 0.0004 gas cushion rounded up
  assert.equal(
    computeBridgeTopUpEth({
      requiredWei: 10_000_000_000_000_000n, // 0.01 ETH
      currentBaseEthWei: 2_000_000_000_000_000n, // 0.002 ETH
    }),
    "0.0084"
  );

  // Prefers Optimism over Ethereum L1 when both have sufficient ETH
  assert.equal(
    pickBestFundingChain(
      {
        optimismEthWei: 5_000_000_000_000_000n,
        ethereumEthWei: 50_000_000_000_000_000n,
      },
      1_000_000_000_000_000n
    ),
    "optimism"
  );

  // Falls back to Ethereum L1 when L2 balances are zero
  assert.equal(
    pickBestFundingChain(
      {
        optimismEthWei: 0n,
        arbitrumEthWei: 0n,
        ethereumEthWei: 20_000_000_000_000_000n,
      },
      1_000_000_000_000_000n
    ),
    "ethereum"
  );

  // Uses Base USDC when L2 ETH is zero and wallet holds >= 2 USDC on Base
  assert.equal(
    pickBestFundingChain(
      {
        optimismEthWei: 0n,
        arbitrumEthWei: 0n,
        ethereumEthWei: 0n,
        baseUsdcRaw: 10_000_000n,
      },
      1_000_000_000_000_000n
    ),
    "base"
  );
});
