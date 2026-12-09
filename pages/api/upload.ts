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
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawPinataJwt =
    process.env.PINATA_JWT || process.env.NEXT_PUBLIC_PINATA_JWT || "";
  const pinataJwt = rawPinataJwt.trim();

  if (!pinataJwt) {
    return res.status(503).json({
      error:
        "IPFS upload is not configured. Add a valid PINATA_JWT in .env (from Pinata -> API Keys -> JWT).",
    });
  }

  if (!isValidJwt(pinataJwt)) {
    return res.status(503).json({
      error:
        "PINATA_JWT in .env is malformed (expected a 3-part JWT token separated by dots, not an API key/secret).",
    });
  }

  try {
    const { type, data, fileName, mimeType } = req.body || {};

    if (type === "json") {
      if (data === undefined) {
        return res.status(400).json({ error: "Missing JSON data" });
      }
      const parsed =
        typeof data === "string"
          ? (() => {
              try {
                return JSON.parse(data);
              } catch {
                return data;
              }
            })()
          : data;

      const pinRes = await fetch(
        "https://api.pinata.cloud/pinning/pinJSONToIPFS",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${pinataJwt}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            pinataMetadata: { name: String(fileName || "basetree-data.json") },
            pinataContent: parsed,
          }),
        }
      );

      const pinBody = await pinRes.json().catch(() => ({}));
      if (!pinRes.ok || !pinBody.IpfsHash) {
        return res.status(502).json({
          error:
            pinBody?.error?.details ||
            pinBody?.error?.reason ||
            pinBody?.error ||
            `Pinata upload failed (${pinRes.status})`,
        });
      }

      const uri = `ipfs://${pinBody.IpfsHash}`;
      return res.status(200).json({
        uri,
        cid: pinBody.IpfsHash,
        gatewayUrl: `/api/ipfs/${pinBody.IpfsHash}`,
      });
    }

    if (type === "file") {
      if (typeof data !== "string" || !data) {
        return res.status(400).json({ error: "Missing base64 file data" });
      }
      const cleanBase64 = data.includes(",") ? data.split(",")[1] : data;
      const buffer = Buffer.from(cleanBase64, "base64");
      if (buffer.byteLength > 5 * 1024 * 1024) {
        return res.status(413).json({ error: "File exceeds 5 MB limit" });
      }

      const form = new FormData();
      const blob = new Blob([buffer], {
        type: String(mimeType || "application/octet-stream"),
      });
      form.append("file", blob, String(fileName || "upload"));

      const pinRes = await fetch(
        "https://api.pinata.cloud/pinning/pinFileToIPFS",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${pinataJwt}`,
          },
          body: form,
        }
      );

      const pinBody = await pinRes.json().catch(() => ({}));
      if (!pinRes.ok || !pinBody.IpfsHash) {
        return res.status(502).json({
          error:
            pinBody?.error?.details ||
            pinBody?.error?.reason ||
            pinBody?.error ||
            `Pinata file upload failed (${pinRes.status})`,
        });
      }

      const uri = `ipfs://${pinBody.IpfsHash}`;
      return res.status(200).json({
        uri,
        cid: pinBody.IpfsHash,
        gatewayUrl: `/api/ipfs/${pinBody.IpfsHash}`,
      });
    }

    return res
      .status(400)
      .json({ error: 'Invalid upload type. Expected "json" or "file".' });
  } catch (err: any) {
    console.error("IPFS upload error:", err);
    return res.status(500).json({
      error: err?.message || "Unexpected upload error",
    });
  }
}
