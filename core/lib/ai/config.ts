import { normalizeX402PriceUsdc } from "../x402/index.ts";
import {
  DEFAULT_DEAL_DESK_CONFIG,
  normalizeDealDeskConfig,
  type PublicDealDeskConfig,
} from "./dealDesk.ts";

export interface OwnerSkillDef {
  id: string;
  command: string; // e.g. "/rates"
  label: string;
  summary: string;
  instructions: string;
  promptTemplate: string;
  needsInput?: boolean;
  placeholder?: string;
  /** Optional x402 Base USDC paywall flag */
  x402Enabled?: boolean;
  /** Normalized Base USDC price string, e.g. "0.50" */
  priceUsdc?: string;
}

export interface OwnerWebhookToolParam {
  name: string;
  description: string;
  required?: boolean;
}

export interface OwnerWebhookToolDef {
  id: string;
  name: string; // snake_case identifier exposed to the LLM
  description: string;
  endpointUrl: string; // HTTPS-only public endpoint
  method: "GET" | "POST";
  params?: OwnerWebhookToolParam[];
}

export interface EnabledToolsMap {
  web_search: boolean;
  query_wallet_transactions: boolean;
  query_wallet_balances: boolean;
  query_wallet_nfts: boolean;
  lookup_basename: boolean;
  read_profile_link: boolean;
  prepare_payment: boolean;
  show_profile_blocks: boolean;
}

export interface BasenameAiConfig {
  version: 1;
  enabled: boolean;
  agentName?: string;
  greeting?: string;
  instructions?: string;
  starterPrompts?: string[];
  enabledTools: EnabledToolsMap;
  customSkills: OwnerSkillDef[];
  customTools: OwnerWebhookToolDef[];
  /** Strictly non-sensitive public Deal Desk preferences (never webhook secrets) */
  dealDesk?: PublicDealDeskConfig;
}

export const DEFAULT_ENABLED_TOOLS: EnabledToolsMap = {
  web_search: true,
  query_wallet_transactions: true,
  query_wallet_balances: true,
  query_wallet_nfts: true,
  lookup_basename: true,
  read_profile_link: true,
  prepare_payment: true,
  show_profile_blocks: true,
};

export const DEFAULT_AI_CONFIG: BasenameAiConfig = {
  version: 1,
  enabled: true,
  agentName: "",
  greeting: "",
  instructions: "",
  starterPrompts: [],
  enabledTools: { ...DEFAULT_ENABLED_TOOLS },
  customSkills: [],
  customTools: [],
  dealDesk: { ...DEFAULT_DEAL_DESK_CONFIG, categories: [...DEFAULT_DEAL_DESK_CONFIG.categories] },
};

export function normalizeCommand(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^\/+/, "")
    .replace(/[^a-z0-9-_]/g, "");
  return cleaned ? `/${cleaned}` : "/skill";
}

export function normalizeToolName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned ? `custom_${cleaned.slice(0, 32)}` : "custom_tool";
}

export function normalizeAiConfig(raw?: Partial<BasenameAiConfig> | null): BasenameAiConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_AI_CONFIG,
      enabledTools: { ...DEFAULT_ENABLED_TOOLS },
      customSkills: [],
      customTools: [],
      dealDesk: normalizeDealDeskConfig(null),
    };
  }

  return {
    version: 1,
    enabled: raw.enabled !== false,
    agentName: typeof raw.agentName === "string" ? raw.agentName.slice(0, 80) : "",
    greeting: typeof raw.greeting === "string" ? raw.greeting.slice(0, 240) : "",
    instructions:
      typeof raw.instructions === "string" ? raw.instructions.slice(0, 2000) : "",
    starterPrompts: Array.isArray(raw.starterPrompts)
      ? raw.starterPrompts
          .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
          .map((p) => p.trim().slice(0, 100))
          .slice(0, 4)
      : [],
    enabledTools: {
      ...DEFAULT_ENABLED_TOOLS,
      ...(raw.enabledTools && typeof raw.enabledTools === "object"
        ? raw.enabledTools
        : {}),
    },
    customSkills: Array.isArray(raw.customSkills)
      ? raw.customSkills
          .filter((s) => s && typeof s.label === "string" && s.label.trim())
          .slice(0, 10)
          .map((s, idx) => {
            const normalizedPrice = normalizeX402PriceUsdc(s.priceUsdc);
            const x402Enabled = Boolean(s.x402Enabled && normalizedPrice);
            return {
              id: s.id || `custom-skill-${idx + 1}`,
              command: normalizeCommand(s.command || s.label),
              label: s.label.trim().slice(0, 48),
              summary: (s.summary || "").trim().slice(0, 140),
              instructions: (s.instructions || "").trim().slice(0, 1200),
              promptTemplate: (
                s.promptTemplate || `Run ${s.label.trim()}`
              )
                .trim()
                .slice(0, 200),
              needsInput: Boolean(s.needsInput),
              placeholder: s.placeholder?.trim().slice(0, 80),
              ...(x402Enabled
                ? { x402Enabled: true, priceUsdc: normalizedPrice }
                : {}),
            };
          })
      : [],
    customTools: Array.isArray(raw.customTools)
      ? raw.customTools
          .filter(
            (t) =>
              t &&
              typeof t.name === "string" &&
              typeof t.endpointUrl === "string" &&
              t.endpointUrl.trim().startsWith("https://")
          )
          .slice(0, 5)
          .map((t, idx) => ({
            id: t.id || `custom-tool-${idx + 1}`,
            name: t.name.startsWith("custom_")
              ? t.name.slice(0, 40)
              : normalizeToolName(t.name),
            description: (t.description || "").trim().slice(0, 240),
            endpointUrl: t.endpointUrl.trim().slice(0, 300),
            method: t.method === "POST" ? "POST" : "GET",
            params: Array.isArray(t.params)
              ? t.params
                  .filter((p) => p && typeof p.name === "string" && p.name.trim())
                  .slice(0, 6)
                  .map((p) => ({
                    name: p.name.trim().replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32),
                    description: (p.description || "").trim().slice(0, 120),
                    required: Boolean(p.required),
                  }))
              : [],
          }))
      : [],
    dealDesk: normalizeDealDeskConfig(raw.dealDesk as Record<string, any> | null),
  };
}

export function isDefaultAiConfig(cfg: BasenameAiConfig): boolean {
  const dd = cfg.dealDesk;
  const isDefaultDealDesk =
    !dd ||
    (dd.enabled === DEFAULT_DEAL_DESK_CONFIG.enabled &&
      !dd.minBudgetUsd &&
      !dd.introFeeUsdc &&
      !dd.qualifyingPrompt?.trim() &&
      JSON.stringify(dd.categories || DEFAULT_DEAL_DESK_CONFIG.categories) ===
        JSON.stringify(DEFAULT_DEAL_DESK_CONFIG.categories));

  return (
    cfg.enabled === true &&
    !cfg.agentName?.trim() &&
    !cfg.greeting?.trim() &&
    !cfg.instructions?.trim() &&
    (!cfg.starterPrompts || cfg.starterPrompts.length === 0) &&
    cfg.customSkills.length === 0 &&
    cfg.customTools.length === 0 &&
    isDefaultDealDesk &&
    Object.entries(DEFAULT_ENABLED_TOOLS).every(
      ([k, v]) => (cfg.enabledTools as any)[k] === v
    )
  );
}
