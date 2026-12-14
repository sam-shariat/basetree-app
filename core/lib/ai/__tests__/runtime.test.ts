import test from "node:test";
import assert from "node:assert/strict";
import { abortable, agentFetch, currentAgentSignal, withAgentSignal } from "../runtime.ts";

test("request cancellation reaches fetch without leaking signals between concurrent requests", async () => {
  const original = globalThis.fetch;
  const signals: AbortSignal[] = [];
  globalThis.fetch = async (_, init) => { signals.push(init!.signal!); return new Response("ok"); };
  try {
    const first = new AbortController(); const second = new AbortController();
    await Promise.all([
      withAgentSignal(first.signal, async () => { await agentFetch("https://example.com"); assert.equal(currentAgentSignal(), first.signal); }),
      withAgentSignal(second.signal, async () => { await agentFetch("https://example.com"); assert.equal(currentAgentSignal(), second.signal); }),
    ]);
    first.abort();
    assert.equal(signals[0].aborted, true);
    assert.equal(signals[1].aborted, false);
    assert.equal(currentAgentSignal(), undefined);
  } finally { globalThis.fetch = original; }
});
test("cancelled work rejects immediately and normal work still completes", async () => {
  const controller = new AbortController();
  const work = abortable(new Promise<void>(() => {}), controller.signal);
  controller.abort(new Error("Stopped"));
  await assert.rejects(() => work, /Stopped/);
  await assert.rejects(() => abortable(Promise.resolve("late"), controller.signal), /Stopped/);
  assert.equal(await abortable(Promise.resolve("ready"), new AbortController().signal), "ready");
});

test("tool deduplication ignores object key order and public errors never expose provider details", async () => {
  const { stableToolCallKey, publicAgentError } = await import("../runtime.ts");
  assert.equal(stableToolCallKey("read", { a: 1, b: 2 }), stableToolCallKey("read", { b: 2, a: 1 }));
  assert.notEqual(stableToolCallKey("read", { a: 1 }), stableToolCallKey("write", { a: 1 }));
  assert.ok(!publicAgentError(new Error("private provider key secret")).includes("secret"));
  assert.match(publicAgentError({}, true), /stopped/);
  assert.match(publicAgentError({ status: 429 }), /busy/);
});
