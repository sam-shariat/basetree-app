import test from "node:test";
import assert from "node:assert/strict";
import { isValidEvmAddress, isValidSolanaAddress, isValidBitcoinAddress } from "../../wallets.ts";

test("malformed imported wallet values fail validation without crashing the editor", () => {
  for (const value of [undefined, null, 123, {}, [], "invalid", ""]) {
    for (const validate of [isValidEvmAddress, isValidSolanaAddress, isValidBitcoinAddress]) assert.equal(validate(value as any), false);
  }
  assert.equal(isValidEvmAddress(` 0x${"2".repeat(40)} `), true);
});
