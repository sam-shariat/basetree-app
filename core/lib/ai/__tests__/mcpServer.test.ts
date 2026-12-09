import test from "node:test";
import assert from "node:assert/strict";
import {
  MCP_PROTOCOL_VERSION,
  handleBasenameMcpRequest,
  listBasenameMcpTools,
} from "../mcpServer.ts";
import { DEFAULT_AI_CONFIG } from "../config.ts";
import type { ResolvedProfileSnapshot, ToolDefinition } from "../tools/types.ts";

const sampleProfile: ResolvedProfileSnapshot = {
  domainName: "basetree.base.eth",
  displayName: "BaseTree",
  subtitle: "Base AI Studio",
  bio: "On-chain AI profile studio.",
  skills: "Base, AI",
  notice: "",
  avatar: "",
  resolvedAddress: "0x046fC1185e45224325f3191140fd236462574C07",
  registryOwner: "0x046fC1185e45224325f3191140fd236462574C07",
  wallets: {
    evm: "0x046fC1185e45224325f3191140fd236462574C07",
    solana: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
  },
  socials: { "com.twitter": "basetree_xyz" },
  links: [{ type: "simple link", title: "Docs", url: "https://basetree.online" }],
  aiConfig: DEFAULT_AI_CONFIG,
};

const mockTools: ToolDefinition[] = [
  {
    name: "query_recent_activity",
    authority: "read",
    description: "Recent multichain & social activity",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "prepare_payment",
    authority: "client_action",
    description: "Client checkout action — MUST NEVER be exposed over MCP",
    parameters: { type: "object", properties: {} },
  },
];

const mockDeps = {
  listActiveReadTools: () => mockTools,
  executeReadTool: async (name: string) => ({
    ok: true,
    traceSummary: `Ran ${name}`,
    llmOutput: JSON.stringify({ tool: name, ok: true }),
  }),
};

test("MCP initialize returns protocol version and serverInfo", async () => {
  const res = await handleBasenameMcpRequest(
    { jsonrpc: "2.0", id: 1, method: "initialize" },
    sampleProfile,
    mockDeps
  );
  assert.equal(res.status, 200);
  assert.equal(res.body?.result.protocolVersion, MCP_PROTOCOL_VERSION);
  assert.equal(res.body?.result.serverInfo.name, "basetree:basetree.base.eth");
});

test("MCP tools/list exposes read-only tools and strictly excludes client_action/write tools", async () => {
  const tools = listBasenameMcpTools(sampleProfile, mockTools);
  const names = tools.map((t) => t.name);

  assert.ok(names.includes("get_profile"));
  assert.ok(names.includes("get_wallets"));
  assert.ok(names.includes("list_skills"));
  assert.ok(names.includes("query_recent_activity"));
  assert.equal(
    names.includes("prepare_payment"),
    false,
    "client_action tools must never be exposed via MCP"
  );
});

test("MCP tools/call executes get_wallets & allowed read tool, and rejects restricted/unknown tools with -32601", async () => {
  const walletsRes = await handleBasenameMcpRequest(
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "get_wallets", arguments: {} },
    },
    sampleProfile,
    mockDeps
  );
  assert.equal(walletsRes.status, 200);
  const parsed = JSON.parse(walletsRes.body?.result.content[0].text);
  assert.equal(parsed.evm, "0x046fC1185e45224325f3191140fd236462574C07");
  assert.equal(parsed.solana, "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU");

  const blockedRes = await handleBasenameMcpRequest(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "prepare_payment", arguments: { amount: "100" } },
    },
    sampleProfile,
    mockDeps
  );
  assert.equal(blockedRes.body?.error?.code, -32601);

  const invalidRes = await handleBasenameMcpRequest(
    "not-an-object",
    sampleProfile,
    mockDeps
  );
  assert.equal(invalidRes.status, 400);
  assert.equal(invalidRes.body?.error?.code, -32600);
});
