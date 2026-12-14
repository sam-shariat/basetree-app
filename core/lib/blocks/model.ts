import { isValidEvmAddress } from "../wallets.ts";
import type { CustomLink } from "../../../types/index.ts";

export type BlockNode = CustomLink & { id: string; [key: string]: unknown };
export const BLOCK_TYPES = ["heading", "text paragraph", "block", "farcaster cast", "nft link", "simple link", "image link", "ipfs image", "youtube video", "soundcloud track", "pdf document", "donate button", "payment button", "nft gallery", "nft slider", "tweet", "twitter timeline", "embed", "token chart"] as const;
export const blockRegistry = Object.fromEntries(BLOCK_TYPES.map(type => [type, { type, richText: type === "block" }]));
export const newBlockId = () => `block-${globalThis.crypto.randomUUID()}`;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** Import without reconstructing records: unknown extension fields must survive. */
export function importBlocks(input: unknown): BlockNode[] {
  if (!Array.isArray(input)) throw new Error("Blocks must be an array.");
  const seen = new Set<string>();
  return input.map(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || typeof raw.type !== "string") throw new Error("Invalid block record.");
    const block = clone(raw) as BlockNode;
    if (typeof block.id !== "string" || !block.id || seen.has(block.id)) block.id = newBlockId();
    seen.add(block.id);
    return block;
  });
}

export function importLegacyBlocks(input: unknown): BlockNode[] {
  const blocks = importBlocks(input);
  return blocks.map((block, index) => ({ block, index })).sort((a, b) => {
    const left = typeof a.block.styles?.order === "number" ? a.block.styles.order : a.index;
    const right = typeof b.block.styles?.order === "number" ? b.block.styles.order : b.index;
    return left - right || a.index - b.index;
  }).map(item => item.block);
}

export function serializeBlocks(blocks: readonly BlockNode[]): CustomLink[] {
  return blocks.map((block, index) => ({ ...clone(block), styles: { ...(block.styles || {}), order: index } }));
}

/** Generated identities and ordering metadata do not make an untouched legacy page dirty. */
export function blockContentKey(blocks: readonly CustomLink[]): string {
  return JSON.stringify(blocks.map(block => {
    const { id: _id, ...rest } = block as BlockNode;
    const { order: _order, ...styles } = rest.styles || {};
    return { ...rest, styles };
  }));
}

export function parseRichText(content: unknown): { document: any[]; error: string | null } {
  try {
    const parsed = typeof content === "string" ? JSON.parse(content) : content;
    const supported = new Set(["paragraph", "heading", "bulletListItem", "numberedListItem", "checkListItem", "table", "file", "image", "video", "audio"]);
    const validNodes = (nodes: any[], depth = 0): boolean => depth < 100 && nodes.every(node => node && supported.has(node.type) && (node.children === undefined || (Array.isArray(node.children) && validNodes(node.children, depth + 1))));
    if (!Array.isArray(parsed) || !parsed.length || !validNodes(parsed)) throw new Error();
    return { document: clone(parsed), error: null };
  } catch {
    return { document: [{ type: "paragraph" }], error: content ? "This text block could not be loaded. Its original content has been preserved." : null };
  }
}

export type BlockOperation =
  | { type: "insert"; block: BlockNode; beforeId?: string }
  | { type: "update"; id: string; patch: Partial<CustomLink> }
  | { type: "move"; id: string; beforeId?: string }
  | { type: "duplicate"; id: string; newId: string }
  | { type: "remove"; id: string };

/** Immutable and atomic: failure anywhere leaves the caller's draft untouched. */
export function applyBlockOperations(input: readonly BlockNode[], operations: readonly BlockOperation[]): BlockNode[] {
  let blocks = clone([...input]);
  for (const operation of operations) {
    if (!["insert", "update", "move", "duplicate", "remove"].includes(operation.type)) throw new Error("Unknown block operation.");
    if (operation.type === "update") {
      if (!operation.patch || typeof operation.patch !== "object" || Array.isArray(operation.patch)) throw new Error("Invalid block changes.");
      for (const field of ["type", "title", "url", "image", "content"] as const) {
        if (field in operation.patch && typeof operation.patch[field] !== "string") throw new Error(`Invalid block ${field}.`);
      }
    }
    const index = "id" in operation ? blocks.findIndex(block => block.id === operation.id) : -1;
    if ("id" in operation && index < 0) throw new Error("This block no longer exists.");
    if (operation.type === "remove") blocks.splice(index, 1);
    else if (operation.type === "update") {
      if ("id" in operation.patch) throw new Error("Block identity cannot be changed.");
      const patch = clone(operation.patch);
      blocks[index] = { ...blocks[index], ...patch, ...(patch.styles ? { styles: { ...blocks[index].styles, ...patch.styles } } : {}) };
    } else if (operation.type === "duplicate") {
      if (!operation.newId || blocks.some(block => block.id === operation.newId)) throw new Error("Duplicate block identity.");
      blocks.splice(index + 1, 0, { ...clone(blocks[index]), id: operation.newId });
    } else {
      if (operation.type === "move" && operation.beforeId === operation.id) continue;
      const block = operation.type === "insert" ? clone(operation.block) : blocks.splice(index, 1)[0];
      if (!block.id || blocks.some(item => item.id === block.id)) throw new Error("Duplicate block identity.");
      const anchor = operation.beforeId === undefined ? blocks.length : blocks.findIndex(item => item.id === operation.beforeId);
      if (anchor < 0) throw new Error("The insertion position no longer exists.");
      blocks.splice(anchor, 0, block);
    }
  }
  return importBlocks(blocks);
}
export const encodedJsonBytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

/** Link validation for draft/publication; unknown legacy types are preserved unchanged. */
export function blockValidationErrors(blocks: readonly CustomLink[]): string[] {
  const errors: string[] = [];
  for (const block of blocks) {
    if (!BLOCK_TYPES.includes(block.type as typeof BLOCK_TYPES[number]) || block.hidden === true || block.styles?.hidden === true) continue;
    if (["payment button", "donate button"].includes(block.type) && !isValidEvmAddress(block.styles?.eth)) {
      errors.push(`${block.title || block.type}: enter a valid receiving EVM wallet before publishing.`);
    }
    const urlTypes = ["simple link", "image link", "youtube video", "soundcloud track", "pdf document", "tweet", "farcaster cast", "embed"];
    if (!urlTypes.includes(block.type)) continue;
    const raw = typeof block.url === "string" ? block.url.trim() : "";
    let valid = false;
    if (/^\/api\/ipfs\/[a-zA-Z0-9]+(?:\/[^\s]*)?$/.test(raw)) valid = true;
    else if (raw) {
      try {
        const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
        const url = new URL(hasScheme ? raw : `https://${raw}`);
        valid = ["https:", "http:", "ipfs:"].includes(url.protocol) && !!url.hostname && !url.username && !url.password;
      } catch { /* Keep the invalid draft editable. */ }
    }
    if (!valid) errors.push(`${block.title || block.type}: enter a valid link or upload a file.`);
  }
  return errors;
}
