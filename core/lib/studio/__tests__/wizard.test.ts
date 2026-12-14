import test from "node:test";
import assert from "node:assert/strict";
import {
  WIZARD_FORCE_OPEN_FOR_TESTING,
  WIZARD_ROLE_PRESETS,
  WIZARD_ASSISTANT_FOCUS_OPTIONS,
  wizardDismissedKey,
  shouldOpenFirstTimeWizard,
  normalizeSocialHandle,
  upsertSocialEntry,
  buildRoleStarterBlocks,
  applyAssistantFocusPreset,
  type WizardRoleId,
  type WizardAssistantFocus,
} from "../wizard.ts";
import { DEFAULT_AI_CONFIG, type BasenameAiConfig } from "../../ai/config.ts";
import { BLOCK_TYPES } from "../../blocks/model.ts";

test("wizardDismissedKey namespaces storage key by scope", () => {
  assert.equal(
    wizardDismissedKey("8453:alice.base.eth:0x1234"),
    "bt:wizard:dismissed:8453:alice.base.eth:0x1234"
  );
  assert.notEqual(
    wizardDismissedKey("8453:alice.base.eth:0x1234"),
    wizardDismissedKey("84532:alice.base.eth:0x1234")
  );
});

test("shouldOpenFirstTimeWizard evaluates blank, populated, recovery, dismissed, and testing modes", () => {
  assert.equal(WIZARD_FORCE_OPEN_FOR_TESTING, false);

  // Blank profile opens when not dismissed and not pending recovery
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "",
      bio: "",
      linksCount: 0,
      socialsCount: 0,
      dismissed: false,
      hasPendingRecovery: false,
      forceOpenForAll: false,
    }),
    true
  );

  // Whitespace-only title/bio counts as blank
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "   ",
      bio: "\n\t",
      linksCount: 0,
      socialsCount: 0,
      dismissed: false,
      hasPendingRecovery: false,
      forceOpenForAll: false,
    }),
    true
  );

  // Populated fields prevent auto-open when forceOpenForAll is false
  const populatedVariants = [
    { title: "Alice" },
    { bio: "Building on Base" },
    { linksCount: 1 },
    { socialsCount: 1 },
  ];
  for (const variant of populatedVariants) {
    assert.equal(
      shouldOpenFirstTimeWizard({
        title: "",
        bio: "",
        linksCount: 0,
        socialsCount: 0,
        dismissed: false,
        hasPendingRecovery: false,
        forceOpenForAll: false,
        ...variant,
      }),
      false
    );
  }

  // Pending recovery prevents auto-open when forceOpenForAll is false
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "",
      bio: "",
      linksCount: 0,
      socialsCount: 0,
      dismissed: false,
      hasPendingRecovery: true,
      forceOpenForAll: false,
    }),
    false
  );

  // Dismissed always returns false even when forceOpenForAll is true
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "",
      bio: "",
      linksCount: 0,
      socialsCount: 0,
      dismissed: true,
      hasPendingRecovery: false,
      forceOpenForAll: true,
    }),
    false
  );
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "Alice",
      bio: "Bio",
      linksCount: 2,
      socialsCount: 1,
      dismissed: true,
      hasPendingRecovery: false,
      forceOpenForAll: false,
    }),
    false
  );

  // Populated profiles open when forceOpenForAll is true and dismissed is false
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "Alice",
      bio: "Builder on Base",
      linksCount: 3,
      socialsCount: 2,
      dismissed: false,
      hasPendingRecovery: true,
      forceOpenForAll: true,
    }),
    true
  );

  // Default forceOpenForAll falls back to WIZARD_FORCE_OPEN_FOR_TESTING (false):
  // skips populated profiles and opens blank ones
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "Alice",
      bio: "Builder",
      linksCount: 2,
      socialsCount: 1,
      dismissed: false,
      hasPendingRecovery: false,
    }),
    false
  );
  assert.equal(
    shouldOpenFirstTimeWizard({
      title: "",
      bio: "",
      linksCount: 0,
      socialsCount: 0,
      dismissed: false,
      hasPendingRecovery: false,
    }),
    true
  );
});

test("normalizeSocialHandle strips protocols, domains, @, query strings, and trailing slashes", () => {
  assert.equal(normalizeSocialHandle("com.twitter", "@alice"), "alice");
  assert.equal(normalizeSocialHandle("com.twitter", "https://x.com/alice/"), "alice");
  assert.equal(
    normalizeSocialHandle("com.twitter", "https://twitter.com/alice?s=20&t=abc"),
    "alice"
  );
  assert.equal(
    normalizeSocialHandle("com.twitter", "http://www.x.com/@alice///#bio"),
    "alice"
  );

  assert.equal(
    normalizeSocialHandle("xyz.farcaster", "https://warpcast.com/alice/"),
    "alice"
  );
  assert.equal(
    normalizeSocialHandle("xyz.farcaster", "https://farcaster.xyz/@alice?tab=casts"),
    "alice"
  );

  assert.equal(
    normalizeSocialHandle("com.github", "https://github.com/alice/"),
    "alice"
  );
  assert.equal(
    normalizeSocialHandle("com.github", "https://www.github.com/@alice?tab=repositories"),
    "alice"
  );

  assert.equal(
    normalizeSocialHandle("org.telegram", "https://t.me/alice/"),
    "alice"
  );
  assert.equal(
    normalizeSocialHandle("org.telegram", "https://t.me/@alice?start=1"),
    "alice"
  );
  assert.equal(normalizeSocialHandle("org.telegram", "  @alice  "), "alice");
  assert.equal(normalizeSocialHandle("com.twitter", "   "), "");
});

test("upsertSocialEntry inserts, updates in place, removes when empty, and leaves unrelated keys untouched", () => {
  const initial = [
    { key: "com.twitter", value: "alice_x" },
    { key: "com.github", value: "alice_gh" },
  ];

  // Insert new entry without mutating input
  const inserted = upsertSocialEntry(initial, "xyz.farcaster", "  alice_fc  ");
  assert.deepEqual(inserted, [
    { key: "com.twitter", value: "alice_x" },
    { key: "com.github", value: "alice_gh" },
    { key: "xyz.farcaster", value: "alice_fc" },
  ]);
  assert.equal(initial.length, 2);

  // Update existing entry in-place without duplicating
  const updated = upsertSocialEntry(inserted, "com.twitter", "alice_new");
  assert.deepEqual(updated, [
    { key: "com.twitter", value: "alice_new" },
    { key: "com.github", value: "alice_gh" },
    { key: "xyz.farcaster", value: "alice_fc" },
  ]);

  // Remove only the cleared key when value is empty or whitespace
  const removed = upsertSocialEntry(updated, "com.github", "   ");
  assert.deepEqual(removed, [
    { key: "com.twitter", value: "alice_new" },
    { key: "xyz.farcaster", value: "alice_fc" },
  ]);

  // Clearing a non-existent key leaves existing entries intact
  const unchanged = upsertSocialEntry(removed, "org.telegram", "");
  assert.deepEqual(unchanged, removed);
});

test("buildRoleStarterBlocks returns 2 valid BlockNodes per role and attaches recipientAddress to payment/donate blocks", () => {
  const recipient = "0x1111111111111111111111111111111111111111";
  const roles: WizardRoleId[] = ["builder", "creator", "founder", "freelancer"];

  assert.deepEqual(
    WIZARD_ROLE_PRESETS.map((preset) => preset.id),
    roles
  );

  for (const role of roles) {
    const blocks = buildRoleStarterBlocks(role, recipient);
    assert.equal(blocks.length, 2);

    for (const block of blocks) {
      assert.ok(typeof block.id === "string" && block.id.length > 0);
      assert.ok(BLOCK_TYPES.includes(block.type as (typeof BLOCK_TYPES)[number]));
      assert.ok(typeof block.title === "string" && block.title.length > 0);
      assert.ok(block.styles && typeof block.styles === "object");

      if (block.type === "payment button" || block.type === "donate button") {
        assert.equal(block.styles?.eth, recipient);
      } else {
        assert.equal(block.styles?.eth, undefined);
      }
    }
  }

  // Without recipientAddress, styles.eth is omitted
  const noRecipientBlocks = buildRoleStarterBlocks("builder");
  assert.equal(noRecipientBlocks[1].styles?.eth, undefined);

  // Founder includes text paragraph content
  const founderBlocks = buildRoleStarterBlocks("founder", recipient);
  assert.equal(founderBlocks[1].type, "text paragraph");
  assert.equal(founderBlocks[1].content, "Building on Base.");
});

test("applyAssistantFocusPreset preserves custom fields, enables agent & dealDesk, and populates starterPrompts & greeting", () => {
  const baseConfig: BasenameAiConfig = {
    ...DEFAULT_AI_CONFIG,
    enabled: false,
    greeting: "",
    instructions: "Always keep answers concise and cite on-chain links.",
    starterPrompts: ["Old prompt"],
    enabledTools: {
      ...DEFAULT_AI_CONFIG.enabledTools,
      prepare_payment: false,
      query_wallet_transactions: false,
      show_profile_blocks: false,
      read_profile_link: false,
    },
    customSkills: [
      {
        id: "skill-1",
        command: "/rates",
        label: "Rates",
        summary: "Share consulting rates",
        instructions: "State hourly and retainer rates.",
        promptTemplate: "What are your rates?",
      },
    ],
    customTools: [
      {
        id: "tool-1",
        name: "fetch_portfolio",
        description: "Fetch portfolio items",
        endpointUrl: "https://example.com/api/portfolio",
        method: "GET",
      },
    ],
    dealDesk: {
      ...DEFAULT_AI_CONFIG.dealDesk!,
      enabled: false,
      minBudgetUsd: 500,
    },
  };

  const focuses: WizardAssistantFocus[] = ["work", "collab", "payments"];
  for (const focus of focuses) {
    const next = applyAssistantFocusPreset(baseConfig, focus, "alice.base.eth");
    const expectedOption = WIZARD_ASSISTANT_FOCUS_OPTIONS.find(
      (opt) => opt.id === focus
    )!;

    assert.equal(next.enabled, true);
    assert.equal(next.dealDesk?.enabled, true);
    assert.equal(next.dealDesk?.minBudgetUsd, 500);
    assert.equal(next.instructions, baseConfig.instructions);
    assert.deepEqual(next.customSkills, baseConfig.customSkills);
    assert.deepEqual(next.customTools, baseConfig.customTools);

    assert.equal(next.starterPrompts?.length, 3);
    assert.deepEqual(next.starterPrompts, expectedOption.starterPrompts);

    assert.ok(next.greeting && next.greeting.includes("alice.base.eth"));
    assert.equal(next.enabledTools.show_profile_blocks, true);
    assert.equal(next.enabledTools.read_profile_link, true);
    assert.equal(next.enabledTools.prepare_payment, focus === "payments");
    assert.equal(next.enabledTools.query_wallet_transactions, focus === "work");
  }

  // Preserves existing non-empty custom greeting
  const withCustomGreeting = applyAssistantFocusPreset(
    { ...baseConfig, greeting: "Hey! Ask me about Base smart contracts." },
    "collab",
    "alice.base.eth"
  );
  assert.equal(
    withCustomGreeting.greeting,
    "Hey! Ask me about Base smart contracts."
  );

  // Falls back to "me" when displayName is blank
  const fallbackName = applyAssistantFocusPreset(baseConfig, "work", "   ");
  assert.ok(fallbackName.greeting?.includes("me's projects"));
});
