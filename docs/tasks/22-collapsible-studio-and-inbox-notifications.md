# Task 22 — Categorized Collapsible Studio Sections, Default-On Requests Inbox & Browser Notifications

## Scope
1. **Default Feature ON (`dealDesk.enabled: true`):**
   - Update `DEFAULT_DEAL_DESK_CONFIG.enabled` to `true` and `normalizeDealDeskConfig` to `enabled: raw.enabled !== false` (`core/lib/ai/dealDesk.ts`), updating `isDefaultAiConfig` in `core/lib/ai/config.ts` so default config does not emit unnecessary ENS records unless modified.
   - Respect explicit opt-out (`dealDesk.enabled === false`) in `pages/api/ai/deal-desk/submit.ts` and `runPrepareIntroRequest`.
2. **Categorized & Collapsible Studio Assistant Tab (`AssistantSetup.tsx`, `ManageDealDesk.tsx`, `ManageCustomSkills.tsx`):**
   - Organize `AssistantSetup.tsx` into clean top-level categories (**Core Assistant**, **Requests & Hiring**, **Monetization & Skills**, **Preview & Integrations**) with single-level collapsible panels (zero nested accordions):
     - **Starter questions:** collapsible, **default expanded (`true`)**.
     - **Requests Inbox** (consumer-friendly name for Private Deal Desk Inbox): feature **default ON (`true`)**, collapsible card **default collapsed (`false`)**, header displays live request count, active/paused status, and alert indicator.
     - **Custom Skills & x402 Pricing:** collapsible card **default collapsed (`false`)**, header displays skill count and paid count.
3. **Consumer-Friendly Copy + Browser Notifications:**
   - Rename user-facing "Private Deal Desk Inbox" / "Verified Deal Brief" copy to consumer-friendly **"Requests Inbox"** / **"Direct Request"** across Studio, `/hire` skill (`skills/catalog.ts`), and `DealBriefCard.tsx` (preserving internal API endpoints, webhooks, and schemas).
   - Add `core/lib/ai/inboxNotifications.ts` supporting native Browser `Notification` permission request, seen-count tracking per Basename in `localStorage`, live background polling in Studio (`pages/name/[name].tsx` + `ManageDealDesk.tsx`), and an in-panel **Browser alerts** toggle + **"Send Test Alert"** button.

## Required Tests
- Unit tests in `core/lib/ai/__tests__/dealDesk.test.ts` verifying default-on `dealDesk.enabled === true`, explicit `enabled: false` opt-out, `isDefaultAiConfig`, and `core/lib/ai/__tests__/inboxNotifications.test.ts` (or in `dealDesk.test.ts`) verifying notification delta calculation / zero-spam gating.
- `npx tsc --noEmit`, `yarn test`, `yarn build`, and live route/Studio checks (`tests/studio-live.mjs`, `http://localhost:3000/name/0xsamy.base.eth`).

## Definition of Done
- [x] Code, `npx tsc --noEmit` (0 errors), `yarn test` (137/137), `yarn build` (exit 0), `tests/studio-live.mjs` (9/9), and HTTP 200 route checks pass.
- [x] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated (`done`).
- [x] Interactive Chrome DevTools inspection on rebuilt Task 22 UI passed (`0` JS runtime errors, `/hire` shows `Send Direct Request` + `Requests Inbox`, `1440×900` & `390×844` clean screenshots).
