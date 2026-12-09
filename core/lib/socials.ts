/**
 * Builds verified, clickable external URLs for ENS / Basename social records.
 * Never produces relative broken paths like `com.xyz.farcasterbasetree`.
 */
export function buildSocialProfileUrl(
  keyOrPlatform: string,
  rawValue: string
): string | undefined {
  const value = String(rawValue || "").trim();
  if (!value) return undefined;

  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value) || /^tel:/i.test(value)) {
    return value;
  }

  const key = keyOrPlatform.trim().toLowerCase();
  const handle = value.replace(/^@+/, "").replace(/^\/+/, "");

  if (key === "email" || (key.includes("mail") && value.includes("@"))) {
    return `mailto:${value}`;
  }
  if (key === "phone") {
    return `tel:${value}`;
  }
  if (key === "xyz.farcaster" || key === "farcaster" || key === "warpcast") {
    if (handle.startsWith("warpcast.com/") || handle.startsWith("farcaster.xyz/")) {
      return `https://${handle}`;
    }
    return `https://warpcast.com/${handle}`;
  }
  if (key === "com.twitter" || key === "twitter" || key === "x") {
    if (handle.startsWith("x.com/") || handle.startsWith("twitter.com/")) {
      return `https://${handle}`;
    }
    return `https://x.com/${handle}`;
  }
  if (key === "com.github" || key === "github") {
    if (handle.startsWith("github.com/")) return `https://${handle}`;
    return `https://github.com/${handle}`;
  }
  if (key === "org.telegram" || key === "telegram") {
    if (handle.startsWith("t.me/")) return `https://${handle}`;
    return `https://t.me/${handle}`;
  }
  if (key === "com.discord" || key === "discord") {
    if (handle.startsWith("discord.gg/") || handle.startsWith("discord.com/")) {
      return `https://${handle}`;
    }
    return undefined;
  }
  if (key === "com.instagram" || key === "instagram") {
    if (handle.startsWith("instagram.com/")) return `https://${handle}`;
    return `https://instagram.com/${handle}`;
  }
  if (key === "com.instagram.threads" || key === "threads") {
    return `https://www.threads.net/@${handle}`;
  }
  if (key === "com.linkedin" || key === "linkedin") {
    if (handle.startsWith("linkedin.com/")) return `https://${handle}`;
    return `https://linkedin.com/in/${handle}`;
  }
  if (key === "com.google.youtube" || key === "youtube") {
    if (handle.startsWith("youtube.com/")) return `https://${handle}`;
    return `https://youtube.com/@${handle}`;
  }
  if (key === "com.medium" || key === "medium") {
    if (handle.startsWith("medium.com/")) return `https://${handle}`;
    return `https://medium.com/@${handle}`;
  }
  if (key === "com.opensea" || key === "opensea") {
    return `https://opensea.io/${handle}`;
  }
  if (key === "org.reddit" || key === "reddit") {
    return `https://reddit.com/u/${handle}`;
  }
  if (key === "com.dribbble" || key === "dribbble") {
    return `https://dribbble.com/${handle}`;
  }
  if (key === "com.facebook" || key === "facebook") {
    return `https://facebook.com/${handle}`;
  }
  if (key === "com.tiktok" || key === "tiktok") {
    return `https://tiktok.com/@${handle}`;
  }
  if (key === "com.whatsapp" || key === "whatsapp") {
    return `https://wa.me/${handle.replace(/[^0-9]/g, "")}`;
  }
  if (key === "com.galxe" || key === "galxe") {
    return `https://app.galxe.com/${handle}`;
  }
  if (key === "url" || key === "url2" || key === "url3" || key === "website") {
    return `https://${handle}`;
  }

  // Fallback: only turn into a URL if it looks like a real hostname
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(handle)) {
    return `https://${handle}`;
  }
  return undefined;
}

/**
 * Formats a social handle cleanly for display (strips redundant full-URL prefixes).
 */
export function formatSocialDisplayValue(rawValue: string): string {
  const value = String(rawValue || "").trim();
  if (!value) return "";
  return value
    .replace(/^https?:\/\/(www\.)?(x\.com|twitter\.com|warpcast\.com|farcaster\.xyz|github\.com|t\.me|instagram\.com|linkedin\.com\/in)\//i, "@")
    .replace(/\/+$/, "");
}
