import { keccak256, toBytes } from "viem";
import { applyBlockOperations, importBlocks, BLOCK_TYPES } from "../blocks/model.ts";
import type { BlockOperation, BlockNode } from "../blocks/model.ts";
import { createBlock } from "../blocks/builder.ts";
import { draftIdentityKey, copyProfile } from "./draft.ts";
import type { DraftProfile } from "./draft.ts";

export interface StudioProposal {
  id: string;
  schemaVersion: 1;
  basename: string;
  baseRevision: string;
  kind: "profile_fields" | "socials_and_links" | "ai_agent_setup" | "block_operations";
  summary: string;
  payload: Record<string, any>;
}
export const draftRevision = (profile: DraftProfile) => keccak256(toBytes(draftIdentityKey(profile)));
function text(value: unknown, limit: number): string {
  if (typeof value !== "string" || value.length > limit) throw new Error("The suggestion contains invalid or oversized text.");
  return value;
}
function safePatch(raw: any): Partial<BlockNode> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid block changes.");
  const patch: any = {};
  for (const [key, value] of Object.entries(raw)) {
    if (["title", "url", "image", "content"].includes(key)) {
      patch[key] = text(value, key === "content" ? 20_000 : 1000);
      if (["url", "image"].includes(key) && value) {
        let valid = /^(?:ipfs:\/\/|\/api\/ipfs\/)[a-zA-Z0-9]+(?:\/[a-zA-Z0-9._-]+)*$/.test(String(value)) && !String(value).includes("..");
        if (/^https:\/\//i.test(String(value))) {
          try { const url = new URL(String(value)); valid = !!url.hostname && !url.username && !url.password; } catch { valid = false; }
        }
        if (!valid) throw new Error("Suggestions can only use valid public HTTPS or IPFS links without credentials.");
      }
    } else if (["hidden", "agentKnowledge"].includes(key)) {
      if (typeof value !== "boolean") throw new Error("Invalid content visibility.");
      patch[key] = value;
    } else if (key === "styles") {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid appearance changes.");
      const styles: Record<string, any> = {};
      for (const [name, setting] of Object.entries(value)) {
        if (!["size", "round", "gap", "popup", "bg", "icon"].includes(name) || !["string", "number", "boolean"].includes(typeof setting)) throw new Error("The assistant cannot change receiving wallets or advanced executable settings.");
        if (typeof setting === "string" && (setting.length > 100 || /url\s*\(|expression|[<>;]/i.test(setting))) throw new Error("Invalid appearance value.");
        styles[name] = setting;
      }
      patch.styles = styles;
    } else throw new Error(`The assistant cannot change block field: ${key}`);
  }
  return patch;
}
export function parseBlockSuggestions(raw: unknown, profile: DraftProfile): BlockOperation[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > 20) throw new Error("Suggest between 1 and 20 content changes.");
  const operations: BlockOperation[] = [];
  for (const value of raw) {
    if (!value || typeof value !== "object") throw new Error("Invalid content suggestion.");
    const item = value as any;
    if (Object.keys(item).some(key => !["operation", "blockId", "blockType", "title", "url", "image", "content", "beforeId", "stylesJson", "hidden", "agentKnowledge"].includes(key))) throw new Error("Unknown content suggestion field.");
    const id = typeof item.blockId === "string" ? item.blockId : "";
    const beforeId = item.beforeId ? text(item.beforeId, 120) : undefined;
    const changes: any = {};
    for (const key of ["title", "url", "image", "content", "hidden", "agentKnowledge"]) if (item[key] !== undefined) changes[key] = item[key];
    if (item.stylesJson !== undefined) {
      if (typeof item.stylesJson !== "string" || item.stylesJson.length > 1000) throw new Error("Invalid appearance changes.");
      changes.styles = JSON.parse(item.stylesJson);
    }
    const patch = safePatch(changes);
    if (item.operation === "insert") {
      if (!BLOCK_TYPES.includes(item.blockType)) throw new Error("Unsupported content type.");
      const block = { ...createBlock(item.blockType), ...patch };
      operations.push({ type: "insert", block, beforeId });
    } else if (item.operation === "update") {
      operations.push({ type: "update", id, patch });
    } else if (item.operation === "move") operations.push({ type: "move", id, beforeId });
    else if (item.operation === "duplicate") operations.push({ type: "duplicate", id, newId: crypto.randomUUID() });
    else if (item.operation === "remove") operations.push({ type: "remove", id });
    else throw new Error("Unknown content operation.");
  }
  applyBlockOperations(importBlocks(profile.links), operations);
  return operations;
}
export function applyStudioProposal(profile: DraftProfile, proposal: StudioProposal): DraftProfile {
  if (proposal.schemaVersion !== 1 || proposal.basename !== profile.name || proposal.baseRevision !== draftRevision(profile)) throw new Error("Your page changed. Ask for a refreshed suggestion before applying it.");
  if (!proposal.id || !proposal.payload || typeof proposal.payload !== "object") throw new Error("Invalid suggestion.");
  const next = copyProfile(profile);
  const payload = proposal.payload;
  if (proposal.kind === "block_operations") {
    if (!Array.isArray(payload.operations) || payload.operations.length > 20) throw new Error("Invalid content operations.");
    // Revalidate received wire operations; never trust a streamed payload to bypass safePatch.
    const operations = payload.operations.map((operation: any) => {
      if (operation.type === "update") return { ...operation, patch: safePatch(operation.patch) };
      if (operation.type === "insert") {
        const block = operation.block;
        if (!block || typeof block.id !== "string" || !BLOCK_TYPES.includes(block.type)) throw new Error("Invalid inserted block.");
        const { id, type, ...values } = block;
        const base = createBlock(type);
        const clean = safePatch(Object.fromEntries(Object.entries(values).filter(([key]) => ["title", "url", "image", "content", "styles", "hidden", "agentKnowledge"].includes(key))));
        return { type: "insert", block: { ...base, ...clean, id }, beforeId: operation.beforeId };
      }
      if (typeof operation.id !== "string" || (operation.type === "duplicate" && typeof operation.newId !== "string") || !["move", "duplicate", "remove"].includes(operation.type)) throw new Error("Invalid content operation.");
      return operation;
    });
    next.links = applyBlockOperations(importBlocks(profile.links), operations);
  } else if (proposal.kind === "profile_fields") {
    for (const [key, value] of Object.entries(payload)) {
      if (!["title", "subtitle", "bio", "skills"].includes(key)) throw new Error("Invalid profile field.");
      next[key] = text(value, key === "bio" ? 3000 : 500);
    }
  } else if (proposal.kind === "ai_agent_setup") {
    const config = { ...next.aiConfig };
    for (const [key, value] of Object.entries(payload)) {
      if (["agentName", "greeting", "instructions"].includes(key)) config[key] = text(value, key === "instructions" ? 4000 : 500);
      else if (key === "starterPrompts" && Array.isArray(value) && value.length <= 3) config[key] = value.map(prompt => text(prompt, 200));
      else throw new Error("Invalid assistant setting.");
    }
    next.aiConfig = config;
  } else if (proposal.kind === "socials_and_links") {
    if (payload.socials) {
      if (typeof payload.socials !== "object" || Array.isArray(payload.socials) || Object.keys(payload.socials).length > 32) throw new Error("Invalid social profiles.");
      for (const [key, value] of Object.entries(payload.socials)) {
        if ((!/^(?:com|org|io|xyz)\.[a-z0-9._-]{1,70}$/i.test(key) && !["url", "url2", "url3", "email", "phone"].includes(key)) || /^xyz\.basetree\./i.test(key)) throw new Error("Invalid social platform.");
        next.socials = { ...next.socials, [key]: text(value, 500) };
      }
    }
    if (payload.links) {
      if (!Array.isArray(payload.links) || payload.links.length > 20) throw new Error("Invalid link suggestions.");
      const urls = new Set(next.links.map(block => block.url));
      for (const entry of payload.links) {
        const patch = safePatch({ title: entry.title, url: entry.url });
        if (!urls.has(patch.url)) { next.links.push({ ...createBlock("simple link"), ...patch }); urls.add(patch.url); }
      }
    }
  } else throw new Error("Unknown suggestion type.");
  return next;
}
export function proposalDiff(profile: DraftProfile, proposal: StudioProposal): string[] {
  const next = applyStudioProposal(profile, proposal);
  const changes: string[] = [];
  const excerpt = (value: any) => typeof value === "string" ? value.slice(0, 240) : JSON.stringify(value).slice(0, 240);
  for (const key of ["title", "subtitle", "bio", "skills", "socials", "aiConfig"]) if (JSON.stringify(profile[key]) !== JSON.stringify(next[key])) changes.push(`${key === "aiConfig" ? "Assistant settings" : key}: ${excerpt(profile[key] ?? "")} → ${excerpt(next[key] ?? "")}`);
  const before = new Map(profile.links.map(block => [block.id, block]));
  for (const block of next.links) {
    if (!before.has(block.id)) changes.push(`Add ${block.title || block.type}`);
    else if (JSON.stringify(before.get(block.id)) !== JSON.stringify(block)) {
      const previous = before.get(block.id)!;
      for (const key of ["title", "url", "content", "hidden", "agentKnowledge"]) if (JSON.stringify(previous[key]) !== JSON.stringify(block[key])) changes.push(`${previous.title || block.type} · ${key}: ${excerpt(previous[key] ?? "")} → ${excerpt(block[key] ?? "")}`);
      if (JSON.stringify(previous.styles) !== JSON.stringify(block.styles)) changes.push(`Update appearance of ${block.title || block.type}`);
    }
  }
  for (const block of profile.links) if (!next.links.some(item => item.id === block.id)) changes.push(`Remove ${block.title || block.type}`);
  if (profile.links.filter(block => next.links.some(item => item.id === block.id)).map(block => block.id).join() !== next.links.filter(block => before.has(block.id)).map(block => block.id).join()) changes.push(`Page order: ${profile.links.map(block => block.title).join(" → ")} becomes ${next.links.map(block => block.title).join(" → ")}`);
  return changes;
}
