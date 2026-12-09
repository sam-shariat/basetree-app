import type { NextApiRequest, NextApiResponse } from "next";
import axios from "axios";
import cheerio from "cheerio";
import { AVAILABLE_LINKS } from "core/utils/constants";
import { CustomLink, LinktreeData, ObjectItem } from "types";

const HANDLE_REGEX = /^[a-zA-Z0-9._-]{1,64}$/;

function classifyLinkType(url: string): string {
  for (const availableLink of AVAILABLE_LINKS) {
    if (!availableLink.av || !availableLink.reg) continue;
    try {
      if (new RegExp(availableLink.reg).test(url)) {
        return availableLink.type;
      }
    } catch {
      // Ignore invalid regex
    }
  }
  return "simple link";
}

async function scrapeLinktree(handle: string): Promise<LinktreeData> {
  try {
    const { data: html } = await axios.get(`https://linktr.ee/${handle}`, {
      timeout: 8000,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; BaseTreeBot/1.0)",
      },
    });
    const $ = cheerio.load(html);

    // Prefer structured __NEXT_DATA__ JSON when present (much more resilient than CSS selectors)
    const nextDataText = $("#__NEXT_DATA__").html();
    if (nextDataText) {
      try {
        const parsed = JSON.parse(nextDataText);
        const account = parsed?.props?.pageProps?.account;
        if (account) {
          const links: CustomLink[] = (account.links || [])
            .filter((item: any) => item?.title && item?.url)
            .map((item: any) => ({
              title: String(item.title),
              url: String(item.url),
              type: classifyLinkType(String(item.url)),
              image: "",
              content: "",
              styles: {
                icon: item.thumbnail || "",
                size: String(item.title).length > 25 ? "lg" : "md",
              },
            }));

          const socials: ObjectItem[] = (account.socialLinks || [])
            .filter((s: any) => s?.type && s?.url)
            .map((s: any) => ({
              key: String(s.type).toLowerCase(),
              value: String(s.url),
            }));

          return {
            title: String(account.pageTitle || account.username || ""),
            bio: String(account.description || ""),
            avatar: String(account.profilePictureUrl || ""),
            links,
            socials,
          };
        }
      } catch {
        // Fall through to DOM extraction
      }
    }

    const title = $("#profile-title").text().trim();
    const bio = $("#profile-description").text().trim() || "";
    const avatar = $("#profile-picture img").attr("src") || "";

    const links: CustomLink[] = [];
    $("#links-container .relative").each((_, element) => {
      const linkTitle = $(element).find("p").text().trim();
      const linkUrl = $(element).find("a").attr("href");
      const linkImage =
        $(element).find('img[data-testid="LinkThumbnailImage"]').attr("src") ||
        "";

      if (linkTitle && linkUrl) {
        links.push({
          title: linkTitle,
          url: linkUrl,
          styles: {
            icon: linkImage,
            size: linkTitle.length > 25 ? "lg" : "md",
          },
          type: classifyLinkType(linkUrl),
          image: "",
          content: "",
        });
      }
    });

    const socials: ObjectItem[] = [];
    $('a[data-testid="SocialIcon"]').each((_, element) => {
      const socialTitle = $(element).attr("title") || "";
      const socialUrl = $(element).attr("href") || "";
      if (socialTitle && socialUrl) {
        socials.push({ key: socialTitle, value: socialUrl });
      }
    });

    return { title, bio, avatar, links, socials };
  } catch (error: any) {
    console.error(`Error scraping Linktree page: ${error?.message || error}`);
    return { title: "", bio: "", avatar: "", links: [], socials: [] };
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<LinktreeData | { error: string }>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawHandle = String(req.query.user || "").trim().replace(/^@/, "");
  if (!HANDLE_REGEX.test(rawHandle)) {
    return res
      .status(400)
      .json({ title: "", bio: "", avatar: "", links: [], socials: [] });
  }

  const userData = await scrapeLinktree(rawHandle);
  return res.status(200).json(userData);
}
