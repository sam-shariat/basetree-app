# Task 25 — Studio UI/UX Polish: Compact Draft Bar, Full Preview-Parity `Page` Tab & Animated Content Picker

**Status:** `done` · **Priority:** `P1` · **Track:** Studio UX / Visual Polish

## 1. Problems to Solve (User-Reported)
1. **Top draft toolbar takes too much vertical space:** `StudioDraftControls.tsx` currently renders full-width `44px` text buttons (`Undo`, `Redo`, `Export draft`), a long inline sentence, and a multi-line recovery prompt (`Recover draft` / `Keep current page`) pushing the editor down — especially on laptop/mobile screens.
2. **`Page` tab hides sections that are visible in Preview:** Users looking at the `Page` tab only see avatar/bio + content blocks (`linksAtom`), while **Social Media links**, **AI Assistant**, **Skills**, and **OnChain Score** appear in `Preview.tsx` but are scattered across `Appearance` (`ManageLayoutBox`), `Assistant`, or the Profile drawer — making `Page` feel disconnected from what visitors actually see.
3. **Add Content picker lacks visual clarity:** `BlockBuilder.tsx` `PaletteItem` renders plain 48px monochrome icon+text buttons (`youtube video`, `token chart`, `payment button`, etc.) instead of showing lightweight animated visual previews of what each block actually looks like.

---

## 2. Detailed Implementation Plan

### Part A — Compact Draft Bar (`components/studio/StudioDraftControls.tsx`)
Redesign `StudioDraftControls.tsx` into a sleek `40px–44px` single-line studio bar (plus a compact inline recovery pill only when needed):
- **Primary row (`Flex justify="space-between" align="center" minH="40px"`):**
  - Left: Icon-only **`36×36px`** `IconButton` controls for **Undo** (`RiArrowGoBackLine`, `aria-label="Undo"`) and **Redo** (`RiArrowGoForwardLine`, `aria-label="Redo"`) with Chakra tooltips (`Undo (⌘Z)`, `Redo (⇧⌘Z)`). Keep exact `aria-label="Undo"` / `"Redo"` so `tests/fixtures/StudioDraftHarness.tsx` keeps matching cleanly! Add safe keyboard listener ignoring editable inputs/textareas/contenteditable.
  - Center/Left badge: Concise pill status (`Saved locally` vs `Storage blocked` with `<Tooltip>` holding `"Draft saved on this device. Click Publish in the header to update your public Basename."` and `role="status"`).
  - Right: Compact `⋯` overflow `<Menu>` (`MenuButton` `36×36px` `aria-label="Draft actions"`) containing **`Export draft`** (keep button text `"Export draft"` cleanly inside `MenuItem`!).
- **Recovery strip (only when `recovery !== null`):**
  - Compact single-bar alert strip (`px={3} py={2} rounded="10px" bg="rgba(0, 82, 255, 0.1)" border="1px solid rgba(0, 82, 255, 0.35)`):
  - Text: `"Saved draft available"` (`"Page changed since draft"` badge if `recovery.baseline !== publishedKey`).
  - Inline compact **`36px`** buttons right-aligned: **`Recover draft`** (primary/subtle accent) and **`Keep current page`** (ghost).

---

### Part B — Full Preview-Parity `Page` Tab (`components/studio/BlockBuilder.tsx`, `pages/name/[name].tsx`)
Reorganize Tab `0` (`Page`) so every visible section from `components/Profile/Preview.tsx` appears in the exact visitor order right on the `Page` canvas, with instant **Show/Hide Switch** + **Edit** controls:

1. **Profile Card (existing, upgraded):**
   - Shows Avatar, Basename handle (`showDomainAtom`), Display Title, Subtitle, Bio, and Skills pills (`showSkillsAtom`).
   - Quick toggles bar (`h="36px"`): `Show handle` (`showDomainAtom`), `Show skills` (`showSkillsAtom`), plus **`Edit profile`** button opening the Profile Drawer.
2. **Social Media Links Card (NEW on `Page` tab):**
   - Renders compact preview chips of all active socials currently in `socialsArrayAtom` (X, Farcaster, GitHub, Telegram, Discord, etc. using `<LinkIcon />`).
   - Visibility `Switch` bound cleanly to `socialButtonsAtom` / `horizontalSocialAtom` (`"Show socials on page"`).
   - **`Edit socials`** button opening the Socials modal/drawer (trigger `openProfileDetailsAtom(true)` scrolled to Socials OR dedicated quick section toggle) so users can add/edit social links directly from `Page`.
3. **AI Assistant Card (NEW on `Page` tab):**
   - Mirrors the visitor AI Assistant block placement in `Preview.tsx`: displays Assistant name (`aiConfigAtom.agentName` or default), greeting snippet, and active skill count badge.
   - Visibility `Switch` bound to `showAiChatAtom` + `aiConfigAtom.enabled` (exact same sync logic used in `ManageLayoutBox.tsx`).
   - **`Edit assistant`** button switching directly to Studio Tab `2` (`setStudioTab(2)` passed via prop or Jotai atom).
4. **Content Blocks (`<SortableContext>`, existing + inline hide/show):**
   - Keep full drag-and-drop, Move Up/Down, Duplicate, Delete, and `Add content` insertion points.
   - Add a quick `36px` **Visibility eye/toggle button** (`RiEyeLine` / `RiEyeOffLine` or compact `<Switch>`) directly on each `CanvasBlock` header so users can hide/show blocks without opening the right-hand inspector! Clearly badge hidden blocks (`Hidden`) in muted styling.
5. **OnChain Score Card (NEW on `Page` tab):**
   - Mirrors `Preview.tsx` bottom OnChain Score placement: compact badge/preview + Visibility `Switch` bound to `showOnChainScoreAtom`.

*Guardrail check:* Avoid duplicating conflicting switches out of sync — every control binds directly to existing Jotai atoms (`showAiChatAtom`, `aiConfigAtom`, `socialButtonsAtom`, `horizontalSocialAtom`, `showDomainAtom`, `showSkillsAtom`, `showOnChainScoreAtom`, `linksAtom`). Maintain `36px–44px` button/switch hit targets and zero nested accordions.

---

### Part C — Animated Component Previews in "Add Content" (`components/studio/BlockTypePreview.tsx` + `components/studio/BlockBuilder.tsx`)
Upgrade `PaletteItem` in `BlockBuilder.tsx` to display mini animated cards using **lightweight pure-CSS + SVG keyframes** (zero heavy MP4/Lottie dependencies, tiny bundle impact, and full `@media (prefers-reduced-motion: reduce)` compliance):

1. Create **`components/studio/BlockTypePreview.tsx`** mapping every `BLOCK_TYPES` key to a sleek `52px`-tall dark obsidian `#080B10` mini-stage (`overflow="hidden"`, crisp `#1F2937` border, `#0052FF` + `#4ADE80` accents):
   - **`youtube video`:** Widescreen video frame with subtle pulsing play icon + sliding timeline scrubber bar.
   - **`simple link`:** Rounded action pill with gentle arrow nudge + subtle border shimmer.
   - **`text paragraph` / `block` / `heading`:** Staggered animated text bars / bold header rule reveal.
   - **`ipfs image` / `image link`:** Framed mountain/horizon silhouette with slow Ken Burns pan (`transform: scale(...)`).
   - **`pdf document`:** Document card with folded corner, crisp `PDF` mono tag, and gentle top-to-bottom highlight scan.
   - **`payment button` / `donate button`:** Base USDC payment pill (`$USDC`) with pulsing emerald confirmation dot.
   - **`soundcloud track`:** 5 vertical audio equalizer bars with staggered `scaleY` animation.
   - **`tweet` / `twitter timeline` / `farcaster cast`:** Mini social post card stack with alternating opacity/slide beats.
   - **`nft link` / `nft gallery` / `nft slider`:** Layered NFT card tiles with gentle horizontal slide/cycle.
   - **`token chart`:** Inline SVG price line (`stroke-dashoffset` animation) + pulsing live dot.
   - **`embed`:** Minimal browser window frame with animated content block load.
2. Upgrade **`PaletteItem`** in `BlockBuilder.tsx`:
   - 2-column grid card (`minH="104px"`, `p={2.5}`, `rounded="12px"`, `bg="var(--bt-bg)"`, `border="1px solid var(--bt-border)"`, `_hover={{ borderColor: "var(--bt-accent)" }}`), rendering `<BlockTypePreview type={type} />` on top and `{icon} + {BLOCK_LABELS[type]}` cleanly below.
   - Preserve `useDraggable({ id: \`palette:\${type}\` })`, `onClick={add}`, keyboard accessibility, and clean `390px` mobile responsiveness.
   - Respect `@media (prefers-reduced-motion: reduce)` (`animation: none`) in both `BlockTypePreview.tsx` (`usePrefersReducedMotion` or CSS `@media` rule).

## 3. Verification & Required Tests
- Ensure `tests/studio-live.mjs` & `tests/fixtures/StudioDraftHarness.tsx` still pass completely (`Undo`, `Redo`, `Export draft`, `Recover draft`, `Keep current page`, `Add content`, block drag/move/hide actions).
- Add automated unit/smoke checks for:
  - Compact `StudioDraftControls` keyboard shortcut & recovery preservation (`core/lib/studio/` tests).
  - Full `BLOCK_TYPES` coverage in `BlockTypePreview.tsx` (every block type has a dedicated visual preview — no missing fallback).
- Run `npx tsc --noEmit`, `yarn test`, `yarn build`, and desktop (`1440px`) + mobile (`390px`) browser QA (including reduced-motion check).

## Definition of Done
- [x] Compact `StudioDraftControls` shipped (`40px` bar, `36×36px` Undo/Redo + keyboard shortcuts, inline recovery banner).
- [x] `Page` tab mirrors all Preview sections (`Profile`, `Socials`, `AI Assistant`, `Blocks` + eye toggles, `OnChain Score`) with working live visibility switches & edit shortcuts.
- [x] Animated `BlockTypePreview` renders cleanly for every block type (`previewCoverage.test.ts` verifies 100% coverage) with reduced-motion support.
- [x] Type-check (`0` errors), unit tests (`144/144`), build, and `tests/studio-live.mjs` pass (interactive connected-wallet Chrome pass noted in `HANDOFF.md`).
