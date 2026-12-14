import test from "node:test";
import assert from "node:assert/strict";
import { runAgentTurnWithFailover } from "../providers.ts";
import type { AgentRunParams } from "../providers.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const toolCall = (name = "read", args = {}) => json({ choices: [{ message: { tool_calls: [{ id: "call-1", function: { name, arguments: JSON.stringify(args) } }] } }] });
const params = (overrides: Partial<AgentRunParams> = {}): AgentRunParams => ({
  systemPrompt: "Test only", messages: [{ role: "user", content: "Help" }],
  tools: [{ name: "read", authority: "read", description: "Read", parameters: { type: "object", properties: {} } }],
  executeTool: async () => ({ ok: true, traceSummary: "Read", llmOutput: "Known content" }),
  callbacks: { onToken() {}, onToolStart() {}, onToolResult() {}, onCard() {}, onCitations() {} },
  ...overrides,
});

async function mocked(work: () => Promise<void>, fetcher: typeof fetch) {
  const savedFetch = globalThis.fetch;
  const keys = ["GEMINI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"];
  const values = keys.map(key => process.env[key]);
  delete process.env.GEMINI_API_KEY;
  process.env.OPENAI_API_KEY = "test-only";
  process.env.ANTHROPIC_API_KEY = "test-only";
  globalThis.fetch = fetcher;
  try { await work(); } finally {
    globalThis.fetch = savedFetch;
    keys.forEach((key, index) => values[index] === undefined ? delete process.env[key] : process.env[key] = values[index]);
  }
}

test("fallback reuses read results without repeating tool execution", async () => {
  let openai = 0, anthropic = 0, executions = 0;
  const tokens: string[] = [];
  await mocked(async () => {
    const request = params({ executeTool: async () => { executions++; return { ok: true, traceSummary: "Read", llmOutput: "Known content" }; } });
    request.callbacks.onToken = token => tokens.push(token);
    const result = await runAgentTurnWithFailover(request);
    assert.equal(result.provider, "anthropic");
    assert.equal(executions, 1);
    assert.deepEqual(tokens, ["Answer"]);
  }, async input => {
    if (String(input).includes("openai")) return ++openai === 1 ? toolCall("read", { a: 1, b: 2 }) : json({}, 503);
    return ++anthropic === 1 ? json({ content: [{ type: "tool_use", id: "other-provider", name: "read", input: { b: 2, a: 1 } }] }) : json({ content: [{ type: "text", text: "Answer" }] });
  });
});

test("an edit proposal or emitted card prevents fallback and duplicate effects", async () => {
  for (const authority of ["compose_no_write", "read"] as const) {
    let calls = 0, executions = 0, cards = 0;
    await mocked(async () => {
      const request = params({ tools: [{ name: "read", authority, description: "Test", parameters: { type: "object", properties: {} } }], executeTool: async () => {
        executions++;
        return { ok: true, traceSummary: "Staged", llmOutput: "Staged", ...(authority === "read" ? { card: { type: "test", data: {} } as any } : {}) };
      } });
      request.callbacks.onCard = () => { cards++; };
      await assert.rejects(() => runAgentTurnWithFailover(request), /503/);
      assert.equal(calls, 2);
      assert.equal(executions, 1);
      assert.equal(cards, authority === "read" ? 1 : 0);
    }, async () => ++calls === 1 ? toolCall() : json({}, 503));
  }
});

test("cancelled tools stop the turn promptly and never start a fallback provider", async () => {
  const controller = new AbortController();
  let calls = 0;
  await mocked(async () => {
    const request = params({ signal: controller.signal, executeTool: async () => {
      controller.abort(new Error("Stopped by visitor"));
      return new Promise(() => {});
    } });
    await assert.rejects(() => runAgentTurnWithFailover(request), /Stopped by visitor/);
    assert.equal(calls, 1);
  }, async () => { calls++; return toolCall(); });
});

test("model-invented tools cannot invoke execution outside the request capabilities", async () => {
  let calls = 0, executions = 0;
  await mocked(async () => {
    await runAgentTurnWithFailover(params({ executeTool: async () => { executions++; throw new Error("must not run"); } }));
    assert.equal(executions, 0);
  }, async () => ++calls === 1 ? toolCall("prepare_payment") : json({ choices: [{ message: { content: "Unavailable" } }] }));
});
