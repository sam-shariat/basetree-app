import { walletsObjectToReceivingMap, isValidEvmAddress } from "../wallets.ts";
import { applyBlockOperations, importBlocks, newBlockId, BLOCK_TYPES } from "./model.ts";
import type { BlockNode } from "./model.ts";
import type { CustomLink } from "../../../types/index.ts";

export const BLOCK_LABELS: Record<string, string> = {
  "simple link": "Link", "text paragraph": "Text", block: "Rich text", heading: "Section heading",
  "image link": "Image with link", "ipfs image": "Image", "pdf document": "PDF document", "youtube video": "Video",
  "payment button": "Receive payment", "donate button": "Tip button", "farcaster cast": "Farcaster post",
  tweet: "X post", "twitter timeline": "X timeline", "soundcloud track": "Audio",
  "nft link": "NFT", "nft gallery": "NFT gallery", "nft slider": "NFT collection", embed: "Website embed", "token chart": "Token chart",
};
export const ESSENTIAL_BLOCKS = ["simple link", "text paragraph", "ipfs image", "pdf document", "youtube video", "payment button"];
export function createBlock(type: string, address = ""): BlockNode {
  if (!BLOCK_TYPES.includes(type as typeof BLOCK_TYPES[number])) throw new Error("This content type is unavailable.");
  return {
    id: newBlockId(), type, title: BLOCK_LABELS[type] || type, url: "", image: "",
    content: type === "block" ? JSON.stringify([{ type: "paragraph", content: [] }]) : "",
    styles: { size: "md", ...(type === "simple link" ? { icon: "RiLinksLine" } : {}), ...(address && ["payment button", "donate button"].includes(type) ? { eth: address } : {}) },
  };
}
export function moveBlockTo(blocks: CustomLink[], id: string, position: number): BlockNode[] {
  if (!Number.isInteger(position) || position < 0 || position >= blocks.length) throw new Error("Choose a position within this page.");
  const remaining = blocks.filter(block => block.id !== id);
  return applyBlockOperations(importBlocks(blocks), [{ type: "move", id, beforeId: remaining[position]?.id }]);
}
export function detectBlockType(raw: string): string {
  try {
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol)) return "simple link";
    if (/(^|\.)youtube\.com$|^youtu\.be$/i.test(url.hostname)) return "youtube video";
    if (/\.pdf$/i.test(url.pathname)) return "pdf document";
    if (/\.(png|jpe?g|gif|webp)$/i.test(url.pathname)) return "image link";
    if (/^(www\.)?(x|twitter)\.com$/i.test(url.hostname) && /\/status\//.test(url.pathname)) return "tweet";
  } catch { /* Leave unrecognized content as an editable link. */ }
  return "simple link";
}
export function publicAssetUrl(raw?: string): string {
  return raw?.startsWith("ipfs://") ? `/api/ipfs/${raw.slice(7)}` : raw || "";
}

/** Receiving defaults come from the page, never the wallet currently managing it. */
export function configuredPaymentRecipient(profile: { wallets?: Record<string, string> | Array<{ key: string; value?: string }>; [key: string]: unknown }): string {
  const address = walletsObjectToReceivingMap(profile.wallets).evm;
  return isValidEvmAddress(address) ? address!.trim() : "";
}
