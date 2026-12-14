import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import { gunzipSync, inflateSync, brotliDecompressSync } from "node:zlib";
import { validateSafePublicUrl } from "./tools/untrusted.ts";
import { abortable, combineAgentSignals, currentAgentSignal } from "./runtime.ts";

export function isPublicIp(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
  }
  return isIP(address) === 6 && /^[23][0-9a-f]{0,3}:/i.test(address) && !/^2001:db8:/i.test(address);
}
export async function resolveSafePublicUrl(raw: string, resolve = (host: string) => lookup(host, { all: true })) {
  const check = validateSafePublicUrl(raw);
  if (!check.ok || !check.url) throw new Error("Only safe public HTTPS URLs can be read.");
  const addresses = await resolve(check.url.hostname.replace(/^\[|\]$/g, ""));
  if (!addresses.length || addresses.some(item => !isPublicIp(item.address))) throw new Error("Private or reserved network destinations are blocked.");
  return { url: check.url, addresses };
}
/** DNS is checked and pinned to the TLS request; every redirect is checked again. */
export async function safePublicFetch(raw: string, init: RequestInit = {}, maxBytes = 250_000, timeoutMs = 6000): Promise<Response> {
  const signals = [currentAgentSignal(), init.signal, AbortSignal.timeout(Math.min(15_000, Math.max(1000, timeoutMs)))].filter((value): value is AbortSignal => !!value);
  const signal = combineAgentSignals(signals);
  let target = raw;
  let method = init.method || "GET";
  let body = typeof init.body === "string" ? init.body : undefined;
  for (let redirects = 0; redirects < 4; redirects++) {
    signal.throwIfAborted();
    const { url, addresses } = await abortable(resolveSafePublicUrl(target), signal);
    signal.throwIfAborted();
    const response = await new Promise<Response>((resolve, reject) => {
      const headers = Object.fromEntries(new Headers(init.headers).entries());
      headers["accept-encoding"] = "identity";
      const req = request(url, {
        method, headers, signal,
        lookup: ((_host: string, options: any, callback: any) => options?.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family)) as any,
      }, res => {
        const parts: Buffer[] = []; let size = 0;
        res.on("data", (part: Buffer) => { size += part.length; if (size > maxBytes) { req.destroy(new Error("External content exceeded the response limit.")); return; } parts.push(part); });
        res.on("error", reject);
        res.on("end", () => {
          try {
            let bytes = Buffer.concat(parts);
            const encoding = res.headers["content-encoding"];
            if (encoding === "gzip") bytes = gunzipSync(bytes, { maxOutputLength: maxBytes });
            else if (encoding === "deflate") bytes = inflateSync(bytes, { maxOutputLength: maxBytes });
            else if (encoding === "br") bytes = brotliDecompressSync(bytes, { maxOutputLength: maxBytes });
            const responseHeaders = new Headers();
            for (const [key, value] of Object.entries(res.headers)) if (value !== undefined && !["content-encoding", "content-length"].includes(key)) responseHeaders.set(key, Array.isArray(value) ? value.join(", ") : value);
            const status = res.statusCode || 502;
            resolve(new Response([204, 205, 304].includes(status) ? null : bytes, { status, headers: responseHeaders }));
          } catch { reject(new Error("External content could not be decoded safely.")); }
        });
      });
      req.on("error", () => reject(new Error(signal.aborted ? "External request stopped." : "External HTTPS request failed.")));
      if (body) req.write(body);
      req.end();
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    if (init.redirect === "error") throw new Error("External redirects are not allowed for this tool.");
    const location = response.headers.get("location");
    if (!location) return response;
    target = new URL(location, url).toString();
    if ([301, 302, 303].includes(response.status)) { method = "GET"; body = undefined; }
  }
  throw new Error("External request redirected too many times.");
}
