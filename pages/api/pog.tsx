import { ImageResponse } from "@vercel/og";
// eslint-disable-next-line @next/next/no-server-import-in-page
import { NextRequest } from "next/server";

export const config = {
  runtime: "edge",
};

function sanitizeAvatarUrl(raw: string | null): string | null {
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

async function loadGoogleFont(fontName: string, text: string) {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
      fontName
    )}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url)).text();
    const resource = css.match(
      /src: url\((.+)\) format\('(opentype|truetype)'\)/
    );
    if (resource) {
      const response = await fetch(resource[1]);
      if (response.status === 200) {
        return await response.arrayBuffer();
      }
    }
  } catch {
    // Graceful fallback to system font
  }
  return null;
}

const ProfileOgHandler = async (req: NextRequest) => {
  const { searchParams } = new URL(req.url);
  const rawName = (searchParams.get("name") || "basetree.base.eth").slice(0, 64);
  const name =
    rawName.includes(".bst") || rawName.includes("base.eth")
      ? rawName
      : `${rawName}.base.eth`;
  const title = (searchParams.get("title") || "").slice(0, 80);
  const subtitle = (searchParams.get("subtitle") || "").slice(0, 100);
  const avatar = sanitizeAvatarUrl(searchParams.get("avatar"));
  const font = (searchParams.get("font") || "Poppins").slice(0, 40);
  const avatarShape = searchParams.get("avatarShape") || "round";
  const bg = searchParams.get("bg");
  const lightMode = searchParams.get("lightmode") === "true";
  const avatarRadius =
    avatarShape === "circle" ? "100%" : avatarShape === "none" ? "0px" : "28px";

  const fontData = await loadGoogleFont(
    font,
    `${name}${title}${subtitle}BaseTree`
  );

  return new ImageResponse(
    (
      <div
        style={{
          background: bg || (lightMode ? "#F4F6FA" : "#080B10"),
          width: "100%",
          height: "100%",
          padding: "64px",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: fontData ? "CustomFont" : "sans-serif",
          flexDirection: "row",
          display: "flex",
          gap: "56px",
        }}
      >
        {avatar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={`${name} avatar`}
            width={260}
            height={260}
            src={avatar}
            style={{
              borderRadius: avatarRadius,
              objectFit: "cover",
              border: lightMode
                ? "2px solid rgba(16, 21, 30, 0.14)"
                : "2px solid rgba(244, 246, 250, 0.18)",
            }}
          />
        )}
        <div
          style={{
            flexDirection: "column",
            display: "flex",
            maxWidth: "620px",
            gap: "12px",
          }}
        >
          {title !== "" && (
            <div
              style={{
                fontSize: 52,
                fontWeight: 700,
                lineHeight: 1.1,
                color: lightMode ? "#080B10" : "#F4F6FA",
              }}
            >
              {title}
            </div>
          )}
          {subtitle !== "" && (
            <div
              style={{
                fontSize: 30,
                lineHeight: 1.3,
                color: lightMode ? "rgba(8, 11, 16, 0.78)" : "rgba(244, 246, 250, 0.82)",
              }}
            >
              {subtitle}
            </div>
          )}
          <div
            style={{
              fontSize: 28,
              color: lightMode ? "#0052FF" : "#78A6FF",
              marginTop: "6px",
            }}
          >
            {name}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      ...(fontData
        ? {
            fonts: [
              {
                name: "CustomFont",
                data: fontData,
                style: "normal",
              },
            ],
          }
        : {}),
    }
  );
};

export default ProfileOgHandler;
