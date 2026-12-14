import { BLOCK_TYPES } from "./model.ts";

export const BLOCK_PREVIEW_TYPES = [...BLOCK_TYPES] as const;

export function hasBlockPreviewType(type: string): boolean {
  return (BLOCK_PREVIEW_TYPES as readonly string[]).includes(type);
}
