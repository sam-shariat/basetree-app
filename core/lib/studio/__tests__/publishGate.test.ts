import test from "node:test";
import assert from "node:assert/strict";
import { createPublicationGate } from "../publishGate.ts";

test("rapid publication clicks cannot start two wallet requests", async () => {
  const gate = createPublicationGate();
  let requests = 0;
  let confirm!: () => void;
  const pending = gate.run(async () => { requests++; await new Promise<void>(resolve => { confirm = resolve; }); return "receipt"; });
  await assert.rejects(() => gate.run(async () => { requests++; }), /already pending/);
  assert.equal(requests, 1);
  confirm();
  assert.equal(await pending, "receipt");
  assert.equal(await gate.run(async () => "next publication"), "next publication");
});

test("cancelled and failed publication attempts release the gate", async () => {
  const gate = createPublicationGate();
  await assert.rejects(() => gate.run(async () => { throw new Error("Wallet rejected"); }), /Wallet rejected/);
  assert.equal(await gate.run(async () => undefined), undefined);
  assert.equal(await gate.run(async () => "ready"), "ready");
});
