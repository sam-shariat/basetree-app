import { keccak256, toBytes } from "viem";
import { parseRichText } from "./model.ts";

export interface PublicBlock { id?: string; type: string; title: string; url?: string; image?: string; content?: string; hidden?: boolean; agentKnowledge?: boolean; extractPdfForAgent?: boolean; styles?: Record<string, any> }
export function visibleBlocks<T extends PublicBlock>(blocks: readonly T[]): Array<T & { id: string }> {
  const seen = new Set<string>();
  return blocks.filter(block => block && block.hidden !== true && block.styles?.hidden !== true).map((block, index) => {
    const baseId = block.id || `legacy-${keccak256(toBytes(JSON.stringify(block))).slice(2, 20)}`;
    const id = seen.has(baseId) ? `${baseId}-${index}` : baseId;
    seen.add(id);
    return { ...block, id };
  });
}
export function knowledgeBlocks<T extends PublicBlock>(blocks: readonly T[]) { return visibleBlocks(blocks).filter(block => block.agentKnowledge !== false); }
export function blockExcerpt(block: PublicBlock): { text: string; status: string } {
  if (block.type === "pdf document") return { text: "", status: "document_link_only_pdf_extraction_unavailable" };
  if (!["text paragraph", "heading", "simple link", "block"].includes(block.type)) return { text: "", status: "metadata_only" };
  if (block.content?.startsWith("ipfs://")) return { text: "", status: "external_content" };
  if (block.type !== "block") return { text: (block.type === "heading" ? block.title : block.content || "").slice(0, 8000), status: "ready" };
  const parsed = parseRichText(block.content);
  if (parsed.error) return { text: "", status: "unsupported_document" };
  const chunks: string[] = [];
  let count = 0;
  const walk = (value: any, depth = 0) => {
    if (!value || depth > 20 || count++ > 2000) return;
    if (Array.isArray(value)) { value.forEach(item => walk(item, depth + 1)); return; }
    if (typeof value !== "object") return;
    if (typeof value.text === "string") chunks.push(value.text);
    else if (typeof value.content === "string") chunks.push(value.content);
    for (const key of ["content", "children", "rows", "cells"]) if (value[key] && typeof value[key] !== "string") walk(value[key], depth + 1);
  };
  walk(parsed.document);
  return { text: chunks.join(" ").slice(0, 8000), status: "ready" };
}
export function listPublishedBlocks(blocks: readonly PublicBlock[], basename: string, origin = "https://basetree.app") {
  return knowledgeBlocks(blocks).slice(0, 100).map(block => {
    const excerpt = blockExcerpt(block);
    const status = block.type === "pdf document" && block.extractPdfForAgent === true && block.url ? "ready_on_read" : excerpt.status;
    return {
      id: block.id, type: block.type, title: block.title, url: block.url || null,
      citation: `${origin.replace(/\/+$/, "")}/${encodeURIComponent(basename)}#block-${encodeURIComponent(block.id)}`,
      contentHash: keccak256(toBytes(JSON.stringify(block))), status, source: "published_base_resolver", record: "xyz.basetree.links",
    };
  });
}
export async function readPublishedBlock(blocks: readonly PublicBlock[], id: string, basename: string, origin?: string, readIpfs?: (uri: string) => Promise<unknown>, extractPdf?: (url: string) => Promise<{ text: string; status: string }>) {
  const block = knowledgeBlocks(blocks).find(block => block.id === id);
  if (!block) throw new Error("This published content is unavailable to the assistant.");
  const listed = listPublishedBlocks([block], basename, origin)[0];
  if (block.type === "pdf document" && block.extractPdfForAgent === true && block.url && extractPdf) {
    const extracted = await extractPdf(block.url);
    return { ...listed, text: extracted.text, status: extracted.status };
  }
  let source = block;
  if (block.content?.startsWith("ipfs://") && readIpfs && ["block", "text paragraph"].includes(block.type)) {
    const content = await readIpfs(block.content);
    source = { ...block, content: typeof content === "string" ? content : JSON.stringify(content) };
  }
  return { ...listed, ...blockExcerpt(source) };
}
