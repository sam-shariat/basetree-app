export function isIpfsReference(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("ipfs://");
}

/** An IPFS URL inside inline JSON is asset data, not a pointer to the entire record. */
export function decodePublishedRecord(raw: string):
  | { kind: "ipfs"; uri: string }
  | { kind: "inline"; value: unknown }
  | { kind: "invalid" } {
  if (isIpfsReference(raw)) return { kind: "ipfs", uri: raw };
  try { return { kind: "inline", value: JSON.parse(raw) }; }
  catch { return { kind: "invalid" }; }
}
