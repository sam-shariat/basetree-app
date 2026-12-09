import { ImageResponse } from "@vercel/og";
// eslint-disable-next-line @next/next/no-server-import-in-page
import { NextRequest } from "next/server";

export const config = {
  runtime: "edge",
};

function sanitizeImageUrl(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("ipfs://")) {
    return `https://gateway.pinata.cloud/ipfs/${raw.slice(7)}`;
  }
  if (raw.startsWith("/api/ipfs/")) {
    return `https://gateway.pinata.cloud/ipfs/${raw.slice(10)}`;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

const OgImageHandler = async (req: NextRequest) => {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get("title") || "BaseTree").slice(0, 80);
  const subtitle = (
    searchParams.get("subtitle") ||
    "Turn your Basename into an on-chain profile."
  ).slice(0, 140);
  const image = sanitizeImageUrl(searchParams.get("image"));

  const fontData = await fetch(
    new URL("../../assets/fonts/PoppinsBold.ttf", import.meta.url)
  )
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .catch(() => null);

  return new ImageResponse(
    (
      <div
        style={{
          background:
            "radial-gradient(circle at 80% 20%, rgba(0, 82, 255, 0.28), #080B10 60%)",
          width: "100%",
          height: "100%",
          padding: "72px",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          color: "#F4F6FA",
          fontFamily: fontData ? '"Poppins"' : "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: image ? "740px" : "100%",
            gap: "18px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: 22,
              color: "#78A6FF",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            BASE MAINNET · BASETREE
          </div>
          <div
            style={{
              fontSize: 60,
              fontWeight: 700,
              lineHeight: 1.08,
              color: "#F4F6FA",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.35,
              color: "#8E9BB0",
            }}
          >
            {subtitle}
          </div>
        </div>

        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={title}
            width={220}
            height={220}
            src={image}
            style={{
              borderRadius: "28px",
              border: "2px solid rgba(226, 232, 240, 0.16)",
              objectFit: "cover",
            }}
          />
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      ...(fontData
        ? {
            fonts: [
              {
                name: "Poppins",
                data: fontData,
                style: "normal",
              },
            ],
          }
        : {}),
    }
  );
};

export default OgImageHandler;
