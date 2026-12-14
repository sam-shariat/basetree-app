# Task 21 — 30-Day Activity Window + Last-10 Social Fallback, Prominent Private Deal Desk Inbox & x402 / Skills UI/UX Polish

## Scope
1. **30-Day Activity Window & Last-10 Social Fallback (`X` & `Farcaster`):**
   - Keep `30` days as the default recent activity window (`core/lib/ai/activityPolicy.ts`).
   - When a profile has zero posts within the past 30 days on a social source (`X` or `Farcaster`), fall back to returning up to the **latest 10 dated posts regardless of age** for that source instead of dropping them cleanly or reporting silence.
   - Surface honest metadata (`usedLatestFallback` / `socialFallback`) across `runQueryRecentActivity`, tool `llmOutput`, `activity` card data, and `ChatBlockCards.tsx` (render up to 10 social posts and clearly label older fallback posts rather than claiming they occurred within 30 days).
2. **Private Deal Desk Inbox Accessibility & Studio UX:**
   - Promote `<ManageDealDesk />` out of the collapsed `"Advanced settings, skills and integrations"` fold inside `AssistantSetup.tsx` so owners see **Private Deal Desk Inbox** immediately on the Studio Assistant tab (plus a quick status pill/count summary, without duplicating `<ManageDealDesk />` inside `ManageAiAgent.tsx`).
   - Reorganize `components/manage/ManageDealDesk.tsx` so **Private Deal Desk Inbox** sits at the top with a prominent unread/count badge, clear EIP-191 privacy explanation, `40px` Unlock / Refresh CTA, category filters, copy contact button, and clean webhook & brief configuration below with `36px–44px` controls.
3. **x402 Payment & Custom Skills UI/UX Polish:**
   - **Studio Owner (`ManageAiAgent.tsx` + `AssistantSetup.tsx`):** Surface Custom Skills & x402 Pricing visibly above/outside deep nesting, normalize button/input heights (`36px–44px`), clarify Base USDC `<TokenLogo />` payout destination, and allow clean preset/custom x402 USDC fee configuration.
   - **Visitor Payment (`X402UnlockCard.tsx`):** Normalize control heights (`40px–44px`), and add an inline **"Swap to Base USDC"** flow (`SwapToPayPanel`) whenever `hasInsufficientUsdc` is true so visitors can fund Base USDC and settle x402 without leaving chat. Preserve on-chain `decimals()` lookup and `BASE_BUILDER_DATA_SUFFIX`.
   - **Skills Menu (`ChatSkillsMenu.tsx`):** Increase tap target heights (`34px–40px` tabs/close) and highlight paid `x402 · USDC` skills + `/hire` Deal Desk command cleanly.

## Required Tests
- Unit tests in `core/lib/ai/__tests__/activity.test.ts` & `core/lib/ai/__tests__/activityX.test.ts`:
  - `selectRecentOrLatestPosts` keeps only in-window items when recent posts exist (`>= 1` within `days`).
  - `selectRecentOrLatestPosts` returns latest up to `10` newest-first valid items with `usedLatestFallback: true` when `0` posts exist within `days`.
  - Future or invalid dates remain excluded.
  - `fetchVerifiedXTimeline` returns latest verified X posts even when older than 30 days.
- `npx tsc --noEmit` exits `0`.
- `yarn test` passes completely.
- `yarn build` succeeds.
- Live route/API verification (`http://localhost:3000`, `tests/studio-live.mjs`, `tests/activity-live.mjs`, desktop `1440px` & mobile `390px` browser check).

## Definition of Done
- [x] Code + unit tests (`npx tsc --noEmit`, `yarn test` 135/135, `yarn build`) pass.
- [x] Live route/API checks (`tests/activity-live.mjs`, `tests/studio-live.mjs`, HTTP 200 endpoints) pass.
- [x] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated (`verified_local`).
- [x] Desktop (`1440px`) & mobile (`390px`) Chrome DevTools visual QA on `http://localhost:3000/0xsamy.base.eth` (including Skills Menu) and `/name/0xsamy.base.eth` wallet-gate view passed with zero JS runtime errors and clean responsive layout (authenticated Studio header/Inbox DOM requires a connected owner wallet session).
