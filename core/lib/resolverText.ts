import { namehash } from "viem/ens";

const textAbi = [{ type: "function", name: "text", stateMutability: "view", inputs: [{ name: "node", type: "bytes32" }, { name: "key", type: "string" }], outputs: [{ type: "string" }] }] as const;

/** Exact resolver read: never silently falls back or treats RPC failures as empty records. */
export async function readResolverText(
  client: { readContract: (request: any) => Promise<unknown> },
  domainName: string,
  key: string,
  resolver: `0x${string}`,
): Promise<string> {
  let value: unknown;
  try {
    value = await client.readContract({ address: resolver, abi: textAbi, functionName: "text", args: [namehash(domainName), key] });
  } catch {
    // RPC errors can contain credential-bearing endpoint URLs.
    throw new Error("Could not read the published record. Check your connection and reload the page.");
  }
  if (typeof value !== "string") throw new Error("The published record could not be read. Please reload and try again.");
  return value;
}
