import { studioAuthMessage, studioRequestDigest, verifyStudioProof } from "../../core/lib/studio/auth.ts";
import type { NextApiRequest, NextApiResponse } from "next";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "7mb",
    },
  },
};

function isValidJwt(token: string): boolean {
  const parts = token.trim().split(".");
  return parts.length === 3 && parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p));
}

interface UploadDependencies { authorize: (body: any) => Promise<boolean> }
async function authorizeUpload(body: any): Promise<boolean> {
  if (!body || typeof body.name !== "string" || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.base\.eth$/.test(body.name) || !body.proof) return false;
  const [{ mainViemClient }, { getBasenameOwnership }, { consumeStudioNonce }] = await Promise.all([
    import("@/core/lib/viemClients"), import("@/core/lib/ens"), import("@/core/lib/studio/nonceStore"),
  ]);
  const { type, data, fileName, mimeType } = body;
  const auth = await verifyStudioProof(body.name, body.proof, studioRequestDigest({ name: body.name, draftProfile: { upload: { type, data, fileName, mimeType } }, messages: [] }), {
    verifySignature: (address, message, signature) => mainViemClient.verifyMessage({ address: address as `0x${string}`, message, signature: signature as `0x${string}` }),
    canManage: async (name, address) => (await getBasenameOwnership(name, address)).canManage,
    consumeNonce: consumeStudioNonce,
  }, "upload");
  return auth.ok;
}
export function createUploadHandler(dependencies: UploadDependencies = { authorize: authorizeUpload }) {
return async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    if (!await dependencies.authorize(req.body)) return res.status(403).json({ error: "Confirm this upload with the wallet that manages your Basename." });
  } catch {
    return res.status(503).json({ error: "Upload authorization is temporarily unavailable. Please try again." });
  }
  // Upload credentials must remain server-only.
  const pinataJwt = (process.env.PINATA_JWT || "").trim();

  if (!pinataJwt) {
    return res.status(503).json({
      error:
        "IPFS upload is not configured. Set server-only PINATA_JWT to the JWT from Pinata → API Keys (not the API key or API secret), then restart or redeploy BaseTree. NEXT_PUBLIC_PINATA_JWT is not used.",
    });
  }

  if (!isValidJwt(pinataJwt)) {
    return res.status(503).json({
      error:
        "PINATA_JWT must contain the JWT from Pinata → API Keys, not the API key or API secret. Copy the complete JWT without a Bearer prefix, then restart or redeploy BaseTree.",
    });
  }

  try {
    const { type, data, fileName, mimeType } = req.body || {};

    const form = new FormData();
    let blob: Blob;
    let name: string;

    if (type === "json") {
      if (data === undefined) {
        return res.status(400).json({ error: "Missing JSON data" });
      }
      let parsed = data;
      if (typeof data === "string") {
        try {
          parsed = JSON.parse(data);
        } catch {
          // Preserve support for uploading a JSON string value.
        }
      }
      name = String(fileName || "basetree-data.json");
      blob = new Blob([JSON.stringify(parsed)], { type: "application/json" });
    } else if (type === "file") {
      if (typeof data !== "string" || !data) {
        return res.status(400).json({ error: "Missing base64 file data" });
      }
      const cleanBase64 = data.includes(",") ? data.slice(data.indexOf(",") + 1) : data;
      if (cleanBase64.length > 4 * Math.ceil((3 * 1024 * 1024) / 3)) {
        return res.status(413).json({ error: "File exceeds 3 MB limit" });
      }
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64) || cleanBase64.length % 4 !== 0) {
        return res.status(400).json({ error: "Invalid base64 file data" });
      }
      const buffer = Buffer.from(cleanBase64, "base64");
      name = String(fileName || "upload");
      blob = new Blob([buffer], {
        type: String(mimeType || "application/octet-stream"),
      });
    } else {
      return res.status(400).json({
        error: 'Invalid upload type. Expected "json" or "file".',
      });
    }

    if (blob.size > 3 * 1024 * 1024) {
      return res.status(413).json({ error: "File exceeds 3 MB limit" });
    }

    form.append("file", blob, name);
    form.append("name", name);
    // Profile assets and overflow JSON must resolve through public IPFS gateways.
    form.append("network", "public");

    const pinRes = await fetch("https://uploads.pinata.cloud/v3/files", {
      method: "POST",
      headers: { Authorization: `Bearer ${pinataJwt}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });

    if (!pinRes.ok) {
      const error = pinRes.status === 401
        ? "Pinata rejected PINATA_JWT. Use a valid, unrevoked JWT from Pinata → API Keys, then restart or redeploy BaseTree."
        : pinRes.status === 403
          ? "Pinata denied this upload. Check that the JWT has public file upload permissions."
          : pinRes.status === 429
            ? "Pinata's upload limit was reached. Check your Pinata usage and try again later."
            : `Pinata upload failed (${pinRes.status}). Check your Pinata account and try again.`;
      return res.status(502).json({ error });
    }

    const pinBody = await pinRes.json().catch(() => null);
    const cid = pinBody?.data?.cid;
    if (typeof cid !== "string" || !/^[a-zA-Z0-9]+$/.test(cid)) {
      return res.status(502).json({ error: "Pinata returned an invalid upload response." });
    }

    return res.status(200).json({
      uri: `ipfs://${cid}`,
      cid,
      gatewayUrl: `/api/ipfs/${cid}`,
    });
  } catch {
    // Never log or relay provider errors: they may contain credentials.
    return res.status(502).json({
      error: "Unable to reach Pinata. Try the upload again shortly.",
    });
  }
}

}
export default createUploadHandler();
