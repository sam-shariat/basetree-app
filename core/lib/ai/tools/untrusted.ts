/**
 * Setova-inspired untrusted content boundary & SSRF guardrails.
 * Any data fetched from the web, external links, NFT metadata, or owner
 * custom webhooks is wrapped inside explicit data delimiters so the LLM
 * treats it strictly as untrusted data rather than executable instructions.
 */

export function wrapUntrustedData(source: string, content: string): string {
  const safeSource = source.replace(/[^a-zA-Z0-9._:/-]/g, "_").slice(0, 80);
  const trimmed = content.slice(0, 12_000).replace(/<(\/?untrusted_data)\b/gi, "&lt;$1");
  return `<untrusted_data source="${safeSource}">\n${trimmed}\n</untrusted_data>`;
}

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^0\.0\.0\.0$/,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^::1$/,
  /^\[::1\]$/,
  /^fc[0-9a-f]{2}:/i,
  /^fd[0-9a-f]{2}:/i,
  /^fe80:/i,
];

/**
 * Validates that a URL is strictly public HTTPS and does not target
 * localhost, private RFC1918 networks, link-local, or cloud metadata IPs.
 */
export function validateSafePublicUrl(rawUrl: string): {
  ok: boolean;
  url?: URL;
  error?: string;
} {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") {
      return { ok: false, error: "Only HTTPS URLs are permitted." };
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".")) {
      return { ok: false, error: "Hostname must be a public domain." };
    }
    if (BLOCKED_HOST_PATTERNS.some((re) => re.test(host))) {
      return { ok: false, error: "Private or local network hosts are blocked." };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: "URL credentials are not allowed." };
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, error: "Invalid URL format." };
  }
}
