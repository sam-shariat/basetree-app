import assert from "node:assert/strict";
import { privateKeyToAccount } from "viem/accounts";
import { studioAuthMessage, studioRequestDigest } from "../core/lib/studio/auth.ts";

const origin = process.env.STUDIO_QA_ORIGIN || "http://localhost:3000";
const basename = "basetree.base.eth";
async function request(path, body) {
  return fetch(`${origin}${path}`, {
    ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(90_000),
  });
}
const checks = [
  ...["/", `/name/${basename}`, "/jesse.base.eth"].map(path => async () => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    console.log(`PASS HTTP 200 ${path}`);
  }),
  async () => {
    for (const body of [
      { context: { mode: "write" } },
      { draftProfile: { links: "invalid" } },
    ]) {
      const response = await request("/api/ai/studio-assist", { name: basename, draftProfile: { links: [] }, messages: [{ role: "user", content: "Help" }], ...body });
      assert.equal(response.status, 400);
    }
    assert.equal((await request("/sw.js")).status, 404);
    console.log("PASS malformed Studio drafts and missing static assets fail safely");
  },
  async () => {
    const response = await request("/api/upload", { type: "file", data: "dGVzdA==" });
    assert.equal(response.status, 403);
    console.log("PASS unsigned upload rejected before provider work");
  },
  async () => {
    const body = { name: basename, draftProfile: { name: basename, links: [] }, messages: [{ role: "user", content: "Help" }], context: { mode: "test", selectedBlockId: null } };
    assert.equal((await request("/api/ai/studio-assist", body)).status, 403);
    // Public, deterministic TEST KEY; never receives funds or sends transactions.
    const account = privateKeyToAccount(`0x${"1".repeat(64)}`);
    const unsigned = { address: account.address, nonce: crypto.randomUUID(), timestamp: Date.now() };
    const proof = { ...unsigned, signature: await account.signMessage({ message: studioAuthMessage(basename, unsigned, studioRequestDigest(body)) }) };
    assert.equal((await request("/api/ai/studio-assist", { ...body, proof })).status, 403);
    console.log("PASS private draft endpoint rejects unsigned and signed non-manager requests");
  },
  async () => {
    const response = await request("/api/ai/chat", { name: basename, draftAiConfig: { instructions: "Unpublished" }, messages: [{ role: "user", content: "Help" }] });
    assert.equal(response.status, 403);
    console.log("PASS public chat cannot select a private draft");
  },
  async () => {
    const path = `/api/agent/${basename}/mcp`;
    const rpc = (method, params) => request(path, { jsonrpc: "2.0", id: 1, method, params });
    const list = await (await rpc("tools/list")).json();
    assert.ok(list.result.tools.some(tool => tool.name === "list_profile_blocks"));
    assert.ok(list.result.tools.some(tool => tool.name === "read_profile_block"));
    assert.ok(!list.result.tools.some(tool => tool.name === "propose_block_changes"));
    const blocks = await (await rpc("tools/call", { name: "list_profile_blocks", arguments: {} })).json();
    assert.equal(blocks.result.isError, false);
    assert.match(blocks.result.content[0].text, /<untrusted_data/);
    const listingText = blocks.result.content[0].text;
    const listed = JSON.parse(listingText.slice(listingText.indexOf("\n") + 1, listingText.lastIndexOf("\n")));
    if (listed.length) {
      const read = await (await rpc("tools/call", { name: "read_profile_block", arguments: { blockId: listed[0].id } })).json();
      assert.equal(read.result.isError, false);
      assert.ok(read.result.content[0].text.includes(listed[0].id));
    }
    const missing = await (await rpc("tools/call", { name: "read_profile_block", arguments: { blockId: "missing-qa-only" } })).json();
    assert.equal(missing.result.isError, true);
    const write = await (await rpc("tools/call", { name: "propose_block_changes", arguments: {} })).json();
    assert.equal(write.error.code, -32601);
    console.log("PASS live MCP listing, grounded content, unknown-block denial and edit rejection");
  },
  async () => {
    const response = await request(`/api/agent/${basename}/llms.txt`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /read_profile_block/);
    console.log("PASS published block discovery documentation");
  },
];
const results = await Promise.allSettled(checks.map(check => check()));
for (const result of results) if (result.status === "rejected") console.error(result.reason.message);
assert.ok(results.every(result => result.status === "fulfilled"), "Live Studio verification failed");
console.log(`PASS ${checks.length} live check groups; no chain writes or owner-model requests performed`);
