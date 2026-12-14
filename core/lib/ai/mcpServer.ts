import { wrapUntrustedData } from "./tools/untrusted.ts";
import { knowledgeBlocks, listPublishedBlocks, readPublishedBlock } from "../blocks/knowledge.ts";
import type {
  ResolvedProfileSnapshot,
  ToolDefinition,
  ToolExecutionResult,
} from "./tools/types.ts";
import { buildSkillsForProfile } from "./skills/catalog.ts";
import { buildSocialProfileUrl, formatSocialDisplayValue } from "../socials.ts";

export interface McpJsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, any>;
}

export interface McpJsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface McpToolSchema {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface McpRuntimeDeps {
  executeReadTool: (
    toolName: string,
    args: Record<string, any>,
    profile: ResolvedProfileSnapshot
  ) => Promise<ToolExecutionResult>;
  listActiveReadTools?: (profile: ResolvedProfileSnapshot) => ToolDefinition[];
}

export const MCP_PROTOCOL_VERSION = "2024-11-05";

/**
 * Strictly read-only MCP tool allowlist.
 * Mutation / client payment signing tools (e.g. prepare_payment) are NEVER
 * exposed over the public MCP server.
 */
const ALLOWED_BUILTIN_MCP_TOOLS = new Set<string>([
  "get_profile",
  "get_wallets",
  "list_skills",
  "list_profile_blocks",
  "read_profile_block",
  "query_recent_activity",
  "query_wallet_transactions",
  "query_wallet_balances",
  "query_wallet_nfts",
  "query_token_price",
  "lookup_basename",
  "check_basename_availability",
]);

const STATIC_PROFILE_MCP_TOOLS: McpToolSchema[] = [
  { name: "list_profile_blocks", description: "List published page content allowed for assistant use, including stable IDs and source citations.", inputSchema: { type: "object", properties: {} } },
  { name: "read_profile_block", description: "Read one published content block by ID. Hidden or excluded content is unavailable; PDFs are link-only.", inputSchema: { type: "object", properties: { blockId: { type: "string", description: "Published block ID" } }, required: ["blockId"] } },
  {
    name: "get_profile",
    description:
      "Return this Basename's verified on-chain identity, bio, skills, resolved socials, and links.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_wallets",
    description:
      "Return this Basename's verified receiving wallets across Base/EVM, Solana, and Bitcoin.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "list_skills",
    description:
      "List the slash skills and custom capabilities configured by this Basename's owner.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

export function listBasenameMcpTools(
  profile: ResolvedProfileSnapshot,
  activeTools?: ToolDefinition[]
): McpToolSchema[] {
  const tools: McpToolSchema[] = [...STATIC_PROFILE_MCP_TOOLS];
  const seen = new Set(tools.map((t) => t.name));

  const customToolNames = new Set(
    (profile.aiConfig.customTools || []).map((t) => t.name)
  );

  for (const tool of activeTools || []) {
    if (seen.has(tool.name)) continue;
    // Fail-closed: strictly enforce read-only authority
    if (tool.authority !== "read") continue;
    if (
      !ALLOWED_BUILTIN_MCP_TOOLS.has(tool.name) &&
      !customToolNames.has(tool.name)
    ) {
      continue;
    }
    seen.add(tool.name);
    tools.push({
      name: tool.name,
      description: tool.description,
      inputSchema: {
        type: "object",
        properties: tool.parameters?.properties || {},
        ...(tool.parameters?.required?.length
          ? { required: tool.parameters.required }
          : {}),
      },
    });
  }

  return tools;
}

function buildStaticProfilePayload(profile: ResolvedProfileSnapshot) {
  return {
    domainName: profile.domainName,
    displayName: profile.displayName,
    subtitle: profile.subtitle,
    bio: profile.bio,
    skills: profile.skills
      ? profile.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    avatar: profile.avatar || null,
    resolvedAddress: profile.resolvedAddress,
    registryOwner: profile.registryOwner,
    socials: Object.entries(profile.socials || {})
      .filter(([, v]) => Boolean(v && String(v).trim()))
      .map(([key, val]) => ({
        key,
        handle: formatSocialDisplayValue(val),
        url: buildSocialProfileUrl(key, val),
      })),
    links: knowledgeBlocks(profile.links || []).slice(0, 25).map((l) => ({
      type: l.type,
      title: l.title,
      url: l.url || null,
    })),
  };
}

function buildWalletsPayload(profile: ResolvedProfileSnapshot) {
  return {
    basename: profile.domainName,
    evm: profile.wallets?.evm || profile.resolvedAddress || null,
    solana: profile.wallets?.solana || null,
    bitcoin: profile.wallets?.bitcoin || null,
  };
}

export async function handleBasenameMcpRequest(
  rawBody: unknown,
  profile: ResolvedProfileSnapshot,
  deps: McpRuntimeDeps
): Promise<{ status: number; body: McpJsonRpcResponse | null }> {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return {
      status: 400,
      body: {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid JSON-RPC request object" },
      },
    };
  }

  const req = rawBody as McpJsonRpcRequest;
  const id = req.id !== undefined ? req.id : null;

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return {
      status: 400,
      body: {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32600,
          message: 'Invalid Request: expected jsonrpc "2.0" and string method',
        },
      },
    };
  }

  if (req.method === "notifications/initialized") {
    return { status: 202, body: null };
  }

  if (req.method === "ping") {
    return {
      status: 200,
      body: { jsonrpc: "2.0", id, result: {} },
    };
  }

  if (req.method === "initialize") {
    return {
      status: 200,
      body: {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: `basetree:${profile.domainName}`,
            version: "1.0.0",
          },
        },
      },
    };
  }

  const activeDefs = deps.listActiveReadTools
    ? deps.listActiveReadTools(profile)
    : [];
  const exposedTools = listBasenameMcpTools(profile, activeDefs);

  if (req.method === "tools/list") {
    return {
      status: 200,
      body: {
        jsonrpc: "2.0",
        id,
        result: { tools: exposedTools },
      },
    };
  }

  if (req.method === "tools/call") {
    const toolName = String(req.params?.name || "").trim();
    const args =
      req.params?.arguments && typeof req.params.arguments === "object"
        ? req.params.arguments
        : {};

    if (!toolName) {
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Missing params.name for tools/call" },
        },
      };
    }

    const isAllowed = exposedTools.some((t) => t.name === toolName);
    if (!isAllowed) {
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          error: {
            code: -32601,
            message: `Unknown or restricted read-only tool: ${toolName}`,
          },
        },
      };
    }

    if (toolName === "list_profile_blocks" || toolName === "read_profile_block") {
      try {
        if (toolName === "read_profile_block" && deps.executeReadTool) {
          const result = await deps.executeReadTool(toolName, args, profile);
          return { status: 200, body: { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: result.llmOutput }], isError: !result.ok } } };
        }
        const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://basetree.app";
        const data = toolName === "list_profile_blocks" ? listPublishedBlocks(profile.links, profile.domainName, origin) : await readPublishedBlock(profile.links, String(args.blockId || ""), profile.domainName, origin);
        return { status: 200, body: { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: wrapUntrustedData("published-page-content", JSON.stringify(data)) }], isError: false } } };
      } catch {
        return { status: 200, body: { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: "This published content is unavailable to the assistant." }], isError: true } } };
      }
    }
    if (toolName === "get_profile") {
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(buildStaticProfilePayload(profile), null, 2),
              },
            ],
            isError: false,
          },
        },
      };
    }

    if (toolName === "get_wallets") {
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(buildWalletsPayload(profile), null, 2),
              },
            ],
            isError: false,
          },
        },
      };
    }

    if (toolName === "list_skills") {
      const skills = buildSkillsForProfile(profile.aiConfig).map((s) => ({
        id: s.id,
        command: s.command,
        label: s.label,
        category: s.category,
        summary: s.summary,
        isCustom: Boolean(s.isCustom),
        ...(s.x402Enabled && s.priceUsdc
          ? {
              pricing: {
                protocol: "x402",
                network: "base",
                chainId: 8453,
                symbol: "USDC",
                amountUsdc: s.priceUsdc,
              },
            }
          : {}),
      }));
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify({ skills }, null, 2) }],
            isError: false,
          },
        },
      };
    }

    try {
      const toolResult = await deps.executeReadTool(toolName, args, profile);
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: toolResult.llmOutput }],
            isError: !toolResult.ok,
          },
        },
      };
    } catch (err: any) {
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  error: err?.message || "Tool execution failed",
                }),
              },
            ],
            isError: true,
          },
        },
      };
    }
  }

  return {
    status: 200,
    body: {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    },
  };
}
