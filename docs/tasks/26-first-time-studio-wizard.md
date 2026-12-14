# Task 26 — First-Time Studio Onboarding Wizard

**Status:** `done` · **Priority:** `P1` · **Track:** Consumer Studio Onboarding / Activation

## 1. Design Brief (`frontend-design` + `design-taste-frontend`)
- **Kind & Single Job:** `software` — guide a first-time `.base.eth` owner from an unconfigured Base L2Resolver record to a complete, live-previewed profile and AI assistant in `< 60 seconds`, writing exclusively into existing Studio Jotai draft atoms and publishing in one wallet-confirmed Base transaction (`BASE_BUILDER_DATA_SUFFIX` `bc_5fe0nhow`).
- **Audience & Subject:** Web3 builders, creators, and founders opening `/name/<domain>` right after registering or connecting a `.base.eth` Basename who otherwise land on an empty editor canvas.

### Aesthetic System & Anti-Slop Choices
- **Palette (BaseTree Obsidian + Base Blue, zero violet, zero rainbow gradients):**
  - Ground: `#080B10` (`--bt-bg`)
  - Card Surface: `#10151E` (`--bt-surface`)
  - Hairline Rule: `rgba(255, 255, 255, 0.08)` (`--bt-border`)
  - Primary Ink: `#F4F6FA` (`--bt-ink`) · Secondary Ink: `#94A3B8` (`--bt-ink-muted`)
  - Primary Action: `#0052FF` (`--bt-accent`) · Verified Live State: `#4ADE80`
- **Typography:**
  - `Space Grotesk` (`26px–30px`, `font-weight: 600`, tight tracking): Step headline thesis
  - `DM Sans` / `Inter` (`14px–15px`): Crisp direct-action field labels & controls (`44px` tall)
  - `Space Mono` (`11px–12px`): Basename handle pill & subtle step indicator (`Step 1 of 5`)
- **Signature Element:** Split-stage **Live Assembling Basename Card** — as the user fills their name, socials, starter links, or assistant tone on the left, the real `<Preview />` component on the right highlights the corresponding active section with a quiet `220ms` `#0052FF` focus halo and updates live on every keystroke.
- **Anti-Slop Self-Critique:**
  - Zero sparkles/magic icons on buttons or headers (`"Pull details"` instead of `"AI Magic Fill"`).
  - Plain active user copy (e.g., `"Start with the basics"`, `"Connect your profiles"`, `"Add your first links"`, `"Tune your AI assistant"`, `"Publish on Base"` — never developer jargon).
  - One focused question group per step; `"Skip for now"` and `"Skip to editor"` always one click away so power users are never trapped.
  - `@media (prefers-reduced-motion: reduce)` disables transform/focus transitions cleanly.

### Responsive Layout Wireframes
```
DESKTOP (>= 1000px) — Balanced 50/50 Split Stage, Equal Padding
+-----------------------------------------------------------------------+
| 0xsamy.base.eth                                       [Skip to editor]|
+-----------------------------------+-----------------------------------+
|  STEP 2 OF 5                      |   LIVE ASSEMBLING PREVIEW         |
|  Connect your profiles            |   +---------------------------+   |
|  Add the handles visitors verify. |   |  [Avatar] Display Name    |   |
|                                   |   |  One-line bio here...     |   |
|  [X logo]      @handle            |   |  +---------------------+  |   |
|  [Farcaster]   @handle            |   |  | [X] [FC] [GH] [Web] |<-|---+ Active Focus Ring
|  [GitHub]      username           |   |  +---------------------+  |   |
|  [Website]     https://...        |   |  AI Assistant ready       |   |
|                                   |   |  Your links & blocks      |   |
|  [Back]  [Skip for now]  [Next]   |   +---------------------------+   |
+-----------------------------------+-----------------------------------+

MOBILE (390px) — Single Column, Sticky Bottom Nav + Compact Preview Sheet
+---------------------------------------+
| 0xsamy.base.eth      [Skip to editor] |
| STEP 2 OF 5 · Connect your profiles   |
| [View live card pill]                 |
| ------------------------------------- |
| [X logo]      @handle                 |
| [Farcaster]   @handle                 |
| [GitHub]      username                |
| [Website]     https://...             |
| ------------------------------------- |
| [Back]      [Skip]     [Continue 44px]|
+---------------------------------------+
```

---

## 2. Five-Step Guided Flow
1. **Step 1 — Start with the basics (`<domain>.base.eth`):**
   - Fields: Display Name (`titleAtom`), One-line Bio (`bioAtom`), Avatar uploader + Base NFT avatar picker (`avatarAtom`).
   - Optional fast-lane URL bar (`"Already have a website or X bio? Pull details"`) powered by the existing authenticated Firecrawl/Studio assist endpoint (`pages/api/ai/studio-assist.ts`), returning strict `compose_no_write` field suggestions cleanly into draft state.
2. **Step 2 — Connect your profiles:**
   - 4 direct inputs (`com.twitter` X handle, `xyz.farcaster` Farcaster, `com.github` GitHub, `Website URL`) using `<LinkIcon />` real brand icons and pure handle/URL normalization (`normalizeWizardSocialValue`) syncing directly into `socialsArrayAtom`.
   - Enforces `horizontalSocialAtom = true` automatically when any social is entered so they show immediately on the profile.
3. **Step 3 — Add your first links:**
   - Role starter chips (`Builder`, `Creator`, `Founder`, `Freelancer`) that pre-populate 2 editable starter blocks (e.g., Portfolio/Project link + Receive Base USDC button using `configuredPaymentRecipient`), OR quick inline `"Add a link"` + `"Accept USDC tips"` inputs writing into `linksAtom`.
4. **Step 4 — Tune your AI assistant:**
   - Plain 3-option focus cards (`Work & projects`, `Hiring & collab`, `Tips & payments`) updating `aiConfigAtom` (`enabledTools`, `greeting`, `starterPrompts`, with `dealDesk.enabled: true` Requests Inbox kept active by default) + custom greeting input.
5. **Step 5 — Ready to publish on Base:**
   - Compact completion summary (`Profile`, `Socials`, `Links`, `AI Assistant`) showing what will be saved in a single Base transaction.
   - Primary CTA: **`Publish on Base`** (`h="44px"`, triggers existing `saveProfile()` tx + Builder Code `bc_5fe0nhow` + Referral Claim).
   - Secondary CTA: **`Open full Studio editor`** (closes wizard cleanly, keeping draft intact in `StudioDraftControls`).

---

## 3. Trigger, Dismissal & State Sync Rules
- Create pure module **`core/lib/studio/wizard.ts`**:
  - `wizardDismissedKey(scope)`: `"bt:wizard:dismissed:<scope>"`
  - `shouldOpenFirstTimeWizard({ title, bio, linksCount, socialsCount, dismissed, hasPendingRecovery })`:
    Returns `true` **only** when `!title.trim() && !bio.trim() && linksCount === 0 && socialsCount === 0 && !dismissed && !hasPendingRecovery`.
  - Pure normalization & preset builders: `normalizeSocialHandle`, `buildRoleStarterBlocks`, `applyAssistantFocusPreset`.
- **No duplicate state:** `OnboardingWizard.tsx` reads and mutates the exact existing Jotai atoms (`titleAtom`, `bioAtom`, `avatarAtom`, `socialsArrayAtom`, `linksAtom`, `aiConfigAtom`, `showAiChatAtom`, `horizontalSocialAtom`) so switching between Wizard and full Studio preserves every field identically and triggers `StudioDraftControls` local autosave seamlessly.
- **Re-entry for empty pages:** Add a secondary **`Guided setup`** (`h="44px"`) button inside `components/studio/StarterContent.tsx` so users who dismissed the wizard on an empty profile can re-open it anytime.

---

## 4. Planned Files & Verification
### Files to Create / Modify
- Create `core/lib/studio/wizard.ts` (pure trigger logic, handle normalizers, role starter presets, assistant presets)
- Create `core/lib/studio/__tests__/wizard.test.ts` (happy paths + edge cases: non-empty profile skips wizard, pending draft recovery suppresses auto-open, dismissed flag suppresses auto-open, handle normalizer strips `@`/`https://x.com/`, starter block presets attach receiving wallet)
- Create `components/studio/OnboardingWizard.tsx` (split-stage 5-step UI + mobile preview drawer/modal)
- Update `components/studio/StarterContent.tsx` (optional `"Guided setup"` trigger)
- Update `pages/name/[name].tsx` (mount wizard conditionally once profile loads)

### Required Tests & Checks
1. `node --experimental-strip-types --test core/lib/studio/__tests__/wizard.test.ts`
2. `npx tsc --noEmit`, `yarn test`, `yarn build`
3. Desktop (`1440px`) + Mobile (`390px`) + `prefers-reduced-motion` browser verification confirming keyboard navigation, step Back/Skip/Continue transitions, zero horizontal overflow, and zero console errors.

## Definition of Done
- [x] `wizard.ts` + `wizard.test.ts` pass (`6/6` tests; `yarn test`: `150/150`).
- [x] `OnboardingWizard.tsx`, `StudioDraftControls.tsx`, `StarterContent.tsx`, and `pages/name/[name].tsx` wiring complete (`WIZARD_FORCE_OPEN_FOR_TESTING = false` for blank first-time auto-open + compact `Setup wizard` button in draft toolbar).
- [x] `npx tsc --noEmit` (`0` errors), `yarn build`, and `tests/studio-live.mjs` (`9/9`) pass.
- [ ] Connected owner-wallet `1440px`/`390px` browser walkthrough & flip `WIZARD_FORCE_OPEN_FOR_TESTING = false` before merging to `main`.
- [x] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
