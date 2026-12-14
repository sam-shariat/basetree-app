import type { NextApiRequest, NextApiResponse } from "next";

const UPSTREAM_GATEWAYS = [
  "https://gateway.pinata.cloud/ipfs/",
  "https://ipfs.io/ipfs/",
  "https://dweb.link/ipfs/",
  "https://w3s.link/ipfs/",
];

const CID_PATH_REGEX = /^[a-zA-Z0-9]+(?:\/[a-zA-Z0-9._-]+)*$/;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawSegments = req.query.cid;
  const segments = Array.isArray(rawSegments)
    ? rawSegments
    : rawSegments
    ? [rawSegments]
    : [];

  if (segments.length === 0) {
    return res.status(400).json({ error: "Missing IPFS CID" });
  }

  const cidPath = segments.join("/");
  if (cidPath.includes("..") || !CID_PATH_REGEX.test(cidPath)) {
    return res.status(400).json({ error: "Invalid IPFS path" });
  }

  for (const gateway of UPSTREAM_GATEWAYS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const upstream = await fetch(`${gateway}${cidPath}`, {
        signal: controller.signal,
        method: req.method,
        redirect: "error",
        headers: { Accept: "*/*" },
      });
      if (!upstream.ok) { clearTimeout(timer); await upstream.body?.cancel(); continue; }

      const contentType =
        upstream.headers.get("content-type") || "application/octet-stream";
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (upstream.body && req.method !== "HEAD") {
        const reader = upstream.body.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 16 * 1024 * 1024) throw new Error("IPFS response too large");
            chunks.push(value);
          }
        } finally { await reader.cancel().catch(() => {}); }
      }
      clearTimeout(timer);
      const buffer = Buffer.concat(chunks);

      res.setHeader("Content-Type", contentType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (/html|javascript|svg|xml/i.test(contentType)) {
        res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data: https:");
        if (/html|javascript|xml/i.test(contentType)) res.setHeader("Content-Disposition", "attachment");
      }
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=86400, stale-while-revalidate=604800"
      );
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      return res.status(200).send(buffer);
    } catch {
      clearTimeout(timer);
      // Try next gateway
    }
  }

  return res.status(502).json({ error: "Failed to fetch IPFS resource" });
}
