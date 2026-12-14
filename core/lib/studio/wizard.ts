import { createBlock } from "../blocks/builder.ts";
import type { BlockNode } from "../blocks/model.ts";
import type { BasenameAiConfig } from "../ai/config.ts";
import { DEFAULT_DEAL_DESK_CONFIG } from "../ai/dealDesk.ts";

/**
 * Controls whether the Studio onboarding wizard opens on every profile or only
 * blank first-time profiles (`false` in production).
 */
export const WIZARD_FORCE_OPEN_FOR_TESTING = false;

export type WizardSocialKey =
  | "com.twitter"
  | "xyz.farcaster"
  | "com.github"
  | "org.telegram";

export type WizardRoleId = "builder" | "creator" | "founder" | "freelancer";

export type WizardAssistantFocus = "work" | "collab" | "payments";

export function wizardDismissedKey(scope: string): string {
  return `bt:wizard:dismissed:${scope}`;
}

export function shouldOpenFirstTimeWizard(input: {
  title?: string;
  bio?: string;
  linksCount: number;
  socialsCount: number;
  dismissed: boolean;
  hasPendingRecovery: boolean;
  forceOpenForAll?: boolean;
}): boolean {
  if (input.dismissed) return false;
  const forceAll = input.forceOpenForAll ?? WIZARD_FORCE_OPEN_FOR_TESTING;
  if (forceAll) return true;
  return (
    !input.hasPendingRecovery &&
    !String(input.title || "").trim() &&
    !String(input.bio || "").trim() &&
    input.linksCount === 0 &&
    input.socialsCount === 0
  );
}

export function normalizeSocialHandle(
  key: WizardSocialKey,
  raw: string
): string {
  let cleaned = String(raw || "").trim();
  if (!cleaned) return "";

  cleaned = cleaned.replace(/^https?:\/\/(www\.)?/i, "");
  if (key === "com.twitter") {
    cleaned = cleaned.replace(/^(x|twitter)\.com\//i, "");
  } else if (key === "xyz.farcaster") {
    cleaned = cleaned.replace(/^(warpcast\.com|farcaster\.xyz)\//i, "");
  } else if (key === "com.github") {
    cleaned = cleaned.replace(/^github\.com\//i, "");
  } else if (key === "org.telegram") {
    cleaned = cleaned.replace(/^(t\.me|telegram\.me)\//i, "");
  }

  cleaned = cleaned
    .split(/[?#]/)[0]
    .replace(/^@+/, "")
    .replace(/\/+$/, "")
    .trim();

  return cleaned.slice(0, 64);
}

export function upsertSocialEntry(
  entries: Array<{ key: string; value: string }>,
  key: string,
  rawValue: string
): Array<{ key: string; value: string }> {
  const value = rawValue.trim();
  const exists = entries.some((entry) => entry.key === key);
  if (!value) {
    return entries.filter((entry) => entry.key !== key);
  }
  if (exists) {
    return entries.map((entry) =>
      entry.key === key ? { key: entry.key, value } : entry
    );
  }
  return [...entries, { key, value }];
}

export interface WizardRolePreset {
  id: WizardRoleId;
  label: string;
  summary: string;
  blocks: Array<{
    type: string;
    title: string;
    url?: string;
    content?: string;
  }>;
}

export const WIZARD_ROLE_PRESETS: readonly WizardRolePreset[] = [
  {
    id: "builder",
    label: "Builder",
    summary: "Project showcase link + Base USDC sponsor button",
    blocks: [
      { type: "simple link", title: "GitHub & Projects", url: "" },
      { type: "payment button", title: "Sponsor / Tip in USDC" },
    ],
  },
  {
    id: "creator",
    label: "Creator",
    summary: "Featured work link + fan tip button",
    blocks: [
      { type: "simple link", title: "Featured Work", url: "" },
      { type: "donate button", title: "Buy me a coffee" },
    ],
  },
  {
    id: "founder",
    label: "Founder",
    summary: "Company website + what you are building card",
    blocks: [
      { type: "simple link", title: "Company Website", url: "" },
      {
        type: "text paragraph",
        title: "What I'm building",
        content: "Building on Base.",
      },
    ],
  },
  {
    id: "freelancer",
    label: "Freelancer",
    summary: "Portfolio link + USDC deposit button",
    blocks: [
      { type: "simple link", title: "Portfolio & Case Studies", url: "" },
      { type: "payment button", title: "Pay Deposit (USDC)" },
    ],
  },
];

export function buildRoleStarterBlocks(
  role: WizardRoleId,
  recipientAddress = ""
): BlockNode[] {
  const preset =
    WIZARD_ROLE_PRESETS.find((item) => item.id === role) ||
    WIZARD_ROLE_PRESETS[0];

  return preset.blocks.map((item) => {
    const block = createBlock(item.type, recipientAddress);
    return {
      ...block,
      title: item.title,
      ...(item.url !== undefined ? { url: item.url } : {}),
      ...(item.content !== undefined ? { content: item.content } : {}),
    };
  });
}

export const WIZARD_ASSISTANT_FOCUS_OPTIONS: ReadonlyArray<{
  id: WizardAssistantFocus;
  title: string;
  subtitle: string;
  starterPrompts: string[];
}> = [
  {
    id: "work",
    title: "Work & projects",
    subtitle: "Highlight recent Base activity, links, and shipped work.",
    starterPrompts: [
      "What are you building right now?",
      "What have you done recently on Base?",
      "Where can I explore your projects?",
    ],
  },
  {
    id: "collab",
    title: "Hiring & collab",
    subtitle: "Help visitors review availability and send direct requests.",
    starterPrompts: [
      "Are you open to collaborations or advisory?",
      "Send a direct hiring or collab request",
      "What are your top skills and links?",
    ],
  },
  {
    id: "payments",
    title: "Tips & payments",
    subtitle: "Make sending USDC or multichain tokens effortless in chat.",
    starterPrompts: [
      "How can I send you USDC on Base?",
      "Tip 5 USDC to support your work",
      "Show your links and wallet info",
    ],
  },
];

export function applyAssistantFocusPreset(
  prev: BasenameAiConfig,
  focus: WizardAssistantFocus,
  displayName?: string
): BasenameAiConfig {
  const option =
    WIZARD_ASSISTANT_FOCUS_OPTIONS.find((item) => item.id === focus) ||
    WIZARD_ASSISTANT_FOCUS_OPTIONS[0];
  const label = String(displayName || "").trim() || "me";
  const defaultGreetings: Record<WizardAssistantFocus, string> = {
    work: `Ask anything about ${label}'s projects, links, or recent Base activity.`,
    collab: `Ask about ${label}'s work or use /hire to send a direct collab or hiring request.`,
    payments: `Ask about ${label}'s work or tip in USDC across any supported chain.`,
  };

  return {
    ...prev,
    enabled: true,
    greeting: prev.greeting?.trim() ? prev.greeting : defaultGreetings[focus],
    starterPrompts: [...option.starterPrompts],
    enabledTools: {
      ...prev.enabledTools,
      show_profile_blocks: true,
      read_profile_link: true,
      prepare_payment:
        focus === "payments" || Boolean(prev.enabledTools?.prepare_payment),
      query_wallet_transactions:
        focus === "work" ||
        Boolean(prev.enabledTools?.query_wallet_transactions),
    },
    dealDesk: {
      ...(prev.dealDesk || DEFAULT_DEAL_DESK_CONFIG),
      enabled: true,
    },
  };
}
