# Handoff — BaseTree

## Next Agent Handoff — Tasks 23 & 25 Implemented + Worktree Cleanups Complete

### Completed This Session
- [x] **Worktree Review Cleanups (1–7 completed; commit split & owner-wallet test remain):**
  - Reconciled `x402PlatformFeeBps: 0` across Free & Pro in `core/lib/billing/plans.ts` (matching direct ERC-20 transfers) and updated `monthlyQuotaMessage`.
  - Unified remaining `"Deal Desk"` UI copy to `"Requests Inbox"` / `"Inbox Requests"` (`AgentInsightsCard.tsx`, `FeaturesSection.tsx`, `FAQ.tsx`).
  - Added shared `inboxCountAtom` & `studioTabAtom` (`core/atoms/index.ts`), synced `pages/name/[name].tsx` & `ManageDealDesk.tsx`, removed unused `ManageAiAgent` import & deleted unused `components/ui/sparkles-text.tsx`, and replaced `scrollIntoView` in Studio header with inner `tabPanelsRef` scrolling.
  - Upgraded `checkAndConsumeChatQuota` and `checkAndConsumeCopilotQuota` in `core/lib/billing/usage.ts` to atomic increment-then-rollback logic.
- [x] **Task 23 — Referral Program & AI Message Credit System** ([spec](tasks/23-referral-and-ai-credits.md))
  - [x] Added client-safe `?ref=` `30d` attribution (`core/lib/billing/referralClient.ts`, `pages/_app.tsx`) and server verification/reward claim (`core/lib/billing/referrals.ts`, `POST /api/referrals/claim`, `GET /api/referrals/status`) with distinct-wallet + Basename ownership + Base receipt + replay Sybil guards.
  - [x] Extended `BillingStore` (`core/lib/billing/usage.ts`) with rollover `bonusCredits` (`+50` referrer / `+30` friend + `3/5`-referral tier bonuses up to `1,000` Free cap) and atomic monthly-then-credits drawdown in `/api/ai/chat`.
  - [x] Added Studio Referral & Credits UI (`ManageProBanner.tsx`, `AgentInsightsCard.tsx`), auto-claim on mint/publish (`RegisterBasenameCard.tsx`, `pages/name/[name].tsx`), `?ref=<domain>` footer link (`ProfileFooter.tsx`), and unit tests (`core/lib/billing/__tests__/referrals.test.ts`).
- [x] **Task 25 — Studio UI/UX Polish: Draft Bar, Preview-Parity `Page` Tab & Animated Previews** ([spec](tasks/25-studio-page-tab-ux-polish.md))
  - [x] Compacted `StudioDraftControls.tsx` into a `40px` toolbar (36px Undo/Redo icons + `⌘Z`/`⇧⌘Z` shortcuts, `Saved locally` status badge, `Export draft` button, and single-bar recovery banner) while keeping accessible button text intact.
  - [x] Mirrored all visible `Preview.tsx` sections inside `BlockBuilder.tsx` (`Profile` with handle/skills toggles, `Social links` visibility & edit, `AI Assistant` toggle & Customize jump, inline block visibility eye toggle, `OnChain Score` visibility switch).
  - [x] Created `core/lib/blocks/previewKinds.ts` & `components/studio/BlockTypePreview.tsx` (CSS/SVG animated previews covering all `19` block types with zero text nodes and `prefers-reduced-motion` support) and wired into `BlockBuilder.tsx`.
- [x] **Verification:** `npx tsc --noEmit` (0 errors), `yarn test` (**144/144** pass including `referrals.test.ts`, `plans.test.ts`, `previewCoverage.test.ts`), `yarn build` (exit 0), `node tests/studio-live.mjs` (9/9 groups pass), and live HTTP/JSON checks on `/`, `/0xsamy.base.eth`, `/name/0xsamy.base.eth`, `/api/billing/status`, `/api/referrals/status`, and fail-closed `400` on invalid `POST /api/referrals/claim`. Local production server running on `http://localhost:3000`.
- [x] **Studio Preview Slide & Eager Socials Hydration Fix:**
  - Hydrated `socialsArrayAtom` immediately on initial Basename load in `pages/name/[name].tsx` (and removed the overwriting `useEffect` in `components/manage/ManageSocials.tsx`) so Social Links appear on the `Page` tab immediately without opening `Edit socials` first and edits persist cleanly.
  - Kept Studio's desktop Right Preview Pane mounted when `isLoaded && desktop` with synchronized `flex-basis`, `opacity`, and `translateX` CSS transitions (`0.34s cubic-bezier(0.22, 1, 0.36, 1)`) plus `prefers-reduced-motion: reduce` support so switching between `Page` and other tabs smoothly slides the preview in/out.
- [x] **Task 26 — First-Time Studio Onboarding Wizard (`WIZARD_FORCE_OPEN_FOR_TESTING = false`)** ([spec](tasks/26-first-time-studio-wizard.md))
  - [x] Created `core/lib/studio/wizard.ts` + `core/lib/studio/__tests__/wizard.test.ts` (first-time-only auto-open on blank profiles, handle normalizers, role starter presets, assistant focus presets).
  - [x] Created split-stage `components/studio/OnboardingWizard.tsx` (5-step guided flow with live `<Preview />` side stage + mobile preview drawer + non-destructive editing), added compact `Setup wizard` button in `StudioDraftControls.tsx` + `"Guided setup"` trigger in `StarterContent.tsx`, and wired into `pages/name/[name].tsx` with pending-recovery check.

### Remaining Work Before Merging to `main`
- [ ] **Task 24 — Growth Playbook: `.base.eth` X Outreach & `$10` X Developer Strategy** ([spec](tasks/24-growth-x-basename-outreach.md))
  - [ ] Run `$0` on-chain Base L2Resolver (`com.twitter` + `xyz.farcaster`) indexing to list `.base.eth` holders without configured BaseTree profiles.
  - [ ] Use `$10` X API v2 credits strictly on read-only bio/activity qualification (`$0.010`/user, `$0.005`/post) and **opt-in** reply/thread workflows (never automated cold DMs).
- [ ] **Commit/PR Hygiene & Connected Owner-Wallet Acceptance:**
  - [ ] Split uncommitted `feat/studio-visual-builder` changes into clean scoped commits/PRs (exclude `public/sitemap-0.xml` timestamp churn).
  - [ ] Perform one real connected owner-wallet Studio acceptance pass (authenticated `Page` tab toggles, animated `Add content` picker, Referral auto-claim, and Requests Inbox unlock at `1440px` and `390px`) before merging to `main` and deploying to Vercel (`basetree.app`).

---

## Active Task 22 — Categorized Collapsible Studio, Consumer-Friendly Requests Inbox & Browser Notifications ([spec](tasks/22-collapsible-studio-and-inbox-notifications.md))

- [x] **Default-On Requests Feature:** Set `DEFAULT_DEAL_DESK_CONFIG.enabled = true` (`raw.enabled !== false`) in `core/lib/ai/dealDesk.ts`, updated `isDefaultAiConfig` in `core/lib/ai/config.ts`, and guarded `pages/api/ai/deal-desk/submit.ts` & `runPrepareIntroRequest` on explicit `enabled === false`.
- [x] **Categorized & Collapsible Studio Assistant Tab:** Categorized `components/studio/AssistantSetup.tsx` (`Core Assistant`, `Direct Requests & Notifications`, `Monetization & Custom Skills`, `Preview & Integrations`); made **Starter questions** collapsible (default open `true`), **Requests Inbox** (`ManageDealDesk.tsx`) collapsible (default closed `false`, feature default ON `true`), and **Custom Skills & x402 Pricing** (`ManageCustomSkills.tsx`) collapsible (default closed `false`).
- [x] **Consumer-Friendly Naming & Browser Notifications:** Renamed user-facing Private Deal Desk UI labels to **Requests Inbox** / **Direct Request** (`ManageDealDesk.tsx`, `DealBriefCard.tsx`, `skills/catalog.ts`) and added `core/lib/ai/inboxNotifications.ts` with 30s background Studio polling in `pages/name/[name].tsx`, `localStorage` seen-count tracking, Notification permission toggle, and `Test Alert` action.
- [x] **Type-Check, Unit Tests, Build & Live Route/API Checks:** `npx tsc --noEmit` (0 errors), `yarn test` (**137/137** pass, including new tests in `dealDesk.test.ts`), `yarn build` (exit 0), `tests/studio-live.mjs` (9/9 groups pass), and HTTP `200` on `/`, `/0xsamy.base.eth`, `/name/0xsamy.base.eth`, `/explore`, and `/api/ai/deal-desk/destination`. Local preview running on `http://localhost:3000`.
- [x] **Browser Visual QA (Task 22 follow-up):** Inspected rebuilt preview (`http://localhost:3000/0xsamy.base.eth` & `/name/0xsamy.base.eth`) in Chrome at `1440×900` and `390×844`: `0` JS runtime errors (only local `_vercel/insights/script.js` 404), clean responsive layout with zero horizontal overflow in screenshots, and **Browse skills** verified `/hire` shows `"Send Direct Request"` + `"Send a hiring, advisory, audit, or collab request directly to this owner's Requests Inbox."`. (Note: `/name/0xsamy.base.eth` rendered the disconnected wallet gate as expected without a connected owner wallet.)

## Active Task 21 — Social Fallback (Last 10), Prominent Deal Desk Inbox & x402 / Skills UX ([spec](tasks/21-social-fallback-dealdesk-x402-ux.md))

- [x] **30-Day Window + Last-10 Social Fallback:** Added `selectRecentOrLatestPosts` in `core/lib/ai/activityPolicy.ts`, updated `core/lib/ai/activityX.ts`, `core/lib/ai/activity.ts`, `core/lib/ai/tools/types.ts`, and `components/Profile/ChatBlockCards.tsx` (render up to 10 social posts with honest fallback notice), plus unit tests in `activity.test.ts` & `activityX.test.ts` and updated `tests/activity-live.mjs`.
- [x] **Prominent Private Deal Desk Inbox:** Reordered `components/manage/ManageDealDesk.tsx` (Inbox first with count pill, category filters, `36px–40px` controls, copy-contact button, Basename link, clear webhook controls), promoted `<ManageDealDesk />` + `<ManageCustomSkills />` into `components/studio/AssistantSetup.tsx` (without duplicate renders in `ManageAiAgent.tsx` via `hideDealDesk` / `hideCustomSkills`), and added a Studio header `Inbox (N)` jump shortcut in `pages/name/[name].tsx`.
- [x] **x402 Payment & Skills UI/UX Polish:** Extracted `components/manage/ManageCustomSkills.tsx` with inline skill editing and `36px–40px` controls, upgraded `components/Profile/X402UnlockCard.tsx` with an inline **"Swap to Base USDC"** (`SwapToPayPanel`) top-up flow when `hasInsufficientUsdc` is true, and enlarged targets + `<TokenLogo />` USDC badges in `components/Profile/ChatSkillsMenu.tsx`.
- [x] **Type-Check, Automated Tests, Build & Live Route/API Verification:** `npx tsc --noEmit` (0 errors), `yarn test` (135/135 pass), `yarn build` (exit 0), `tests/activity-live.mjs` (`social: 14` verified on `0xsamy.base.eth`), `tests/studio-live.mjs` (9/9 groups pass), and HTTP 200 across `/`, `/0xsamy.base.eth`, `/name/0xsamy.base.eth`, `/explore`, `/llms.txt`, `/pricing.md`, and `/api/ai/deal-desk/destination` (`inboxCount: 1`). Local production server running on `http://localhost:3000`.
- [x] **Browser Visual QA (1440px / 390px):** Inspected `http://localhost:3000/0xsamy.base.eth` and `http://localhost:3000/name/0xsamy.base.eth` in Chrome at `1440px` and `390px`: zero JS/React runtime errors (only local `_vercel/insights/script.js` 404 on localhost), `scrollWidth === clientWidth` (`1440 === 1440`) on desktop, Skills Menu (`10` skills, single-row `36px` category tabs, `36x36px` close button) rendered and closed cleanly, and responsive `390px` layout verified cleanly via screenshots. (Note: `/name/0xsamy.base.eth` in Chrome showed the disconnected wallet gate as expected; authenticated Studio owner tabs require an active connected owner wallet session.)

## Active Initiative — Phases 1–4 Plan (Bugs, Firecrawl, CRO/AI-SEO/Studio Polish, Insights & Explore)

- [x] **Phase 1 — Fix Base NFTs, Fix X Recent Posts, Fix Hero Quota & Resolver** ([spec](tasks/17-nft-x-hero-fixes.md))
  - [x] Shared NFT spam & allowlist filter (`core/lib/nfts/spamFilter.ts`), fix `runQueryWalletNfts` (remove `excludeFilters[]=SPAM`, HTTP check + OpenSea fallback, `pageSize` expansion), wire `/api/nfts` and clean `AddNFTAvatar.tsx`.
  - [x] Reliable & cheap X timeline fetcher (`core/lib/ai/activityX.ts`) with Redis cache + `TWITTERAPI_IO_KEY` / `APIFY_TOKEN` (`apidojo~tweet-scraper` + `kaitoeasyapi` fallback) / `X_BEARER_TOKEN` / `syndication` waterfall, strict `verifiedXPost` + `<untrusted_data>`.
  - [x] Showcase demo exemption in `core/lib/billing/plans.ts` & `pages/api/ai/chat.ts` (keep per-IP rate limit), dynamic `getBasenameResolver` + legacy `PublicResolver` fallback preserved via default resolver path.
  - [x] Unit tests (`spamFilter.test.ts`, `activityX.test.ts`, `plans.test.ts`) + `npx tsc --noEmit` + `yarn test` + live verification.
- [x] **Phase 2 — Firecrawl Web Search, Link Reader, Studio URL Auto-Fill & Opt-In PDF Knowledge** ([spec](tasks/18-firecrawl-web-copilot-pdf.md))
  - [x] Upgraded `runWebSearch` with cached Firecrawl `/v2/search` Tier 2 fallback (`core/lib/ai/firecrawl.ts`).
  - [x] Upgraded `runReadProfileLink` with cached Firecrawl `/v2/scrape` fallback for JS-heavy/SPA pages.
  - [x] Studio Copilot "Draft from URL" input/flow using cached Firecrawl Markdown scrape inside revision-bound proposals (`StudioAiCopilot.tsx`, `studio-assist.ts`).
  - [x] Opt-in PDF knowledge extraction toggle (`extractPdfForAgent`) + Redis permanent CID cache (`core/lib/ai/pdfKnowledge.ts`, `BlockBuilder.tsx`, `knowledge.ts`, `blockKnowledge.ts`).
  - [x] Unit tests (`firecrawl.test.ts`, `pdfKnowledge.test.ts`, `blockKnowledge.test.ts`) + `npx tsc --noEmit` + `yarn test`.
- [x] **Phase 3 — Whole-Product UI/UX, CRO & AI-SEO Polish** ([spec](tasks/19-cro-ai-seo-studio-polish.md))
  - [x] Unified Basename check/action bar in `HeroSection.tsx`, transparent Free vs. Pro pricing section (`#pricing`) in `FeaturesSection.tsx` (sourced from `plans.ts`), `Header.tsx` & `Footer.tsx` nav updates (`Explore`, `Pricing`), `pages/index.tsx` OG `summary_large_image` + dead code cleanup.
  - [x] AI-SEO root endpoints (`/llms.txt`, `/pricing.md`) + JSON-LD schemas on homepage & public profiles (`pages/[name].tsx`).
  - [x] Decluttered `BlockBuilder.tsx` inter-block rails + Chakra `<Select>`, fixed `Donate.tsx` empty wallet fallback, fixed mobile CTA button wrapping in `RegisterBasenameCard.tsx`. (Note: kept `pages/name/[name].tsx` monolithic state intact to avoid disturbing verified Studio acceptance bindings.)
  - [x] Automated tests (`rootDiscovery.test.ts`) + `npx tsc --noEmit` + `yarn test` + desktop (`1440px`) / mobile (`390px`) browser QA.
- [x] **Phase 4 — Agent Insights Card, Public Showcase (`/explore`) & Final Release QA** ([spec](tasks/20-insights-and-explore.md))
  - [x] Studio `AgentInsightsCard.tsx` + privacy-safe Redis counters (`core/lib/billing/usage.ts`, `deal-desk/submit.ts`, `chat.ts`, `/api/billing/status`).
  - [x] Public curated `/explore` showcase (`pages/explore.tsx`, `core/lib/explore/featured.ts`) with live profiles, skills badges, jump bar, and direct Profile & Chat / `agent.json` links.
  - [x] Updated `.env.example`, ran full `npx tsc --noEmit`, `yarn test`, `yarn build`, live route/API checks, and browser visual QA (`1440px` / `390px`). Local preview only; not pushed or deployed until user reviews & adds X key.

## Active Work — Activity, chat and Pro editor research

- [x] Task 13 verified locally: date-verified 30-day digest (1–90 supported), newest-first results, honest provider/chain coverage, friendly dates and existing-key Alchemy fallback. Live production scan covers all five chains with two recent transactions/eight GitHub events. Firecrawl authenticated HTTP 200; no indexed recent X posts, public Farcaster no verified recent results. Optional authenticated Neynar remains untested without credentials; no completeness claim. 116/116 tests, type-check, build, live MCP/route checks and desktop/mobile UI pass. [Spec/evidence](tasks/13-recent-activity.md).
- [x] Task 14 verified locally: 960px desktop conversation with responsive mobile height, Agent details menu for agent.json/llms.txt, clear dates/source states and working empty tabs. 1440/390 browser reports pass with zero errors/overflow/scroll jumps. Temporary fixtures removed from production. [Spec/evidence](tasks/14-conversation-ui.md).
- [x] Task 15 research: Base Ledgers is early access and requires an operator/Portal settlement design. Deposit sender/amount remain public; internal ledger transfer privacy differs from direct tips. [Feasibility and prerequisites](tasks/15-private-payments.md); no compatible verified production integration, funds moved or private-payment toggle.
- [x] Task 16 research: [separate editor/cost document](tasks/pro-website-editor-research.md) compares Puck, GrapesJS core/Studio, Craft.js and Webstudio. Puck fits reusable React/agent components; Studio Startup $200/month. Estimated bounded MVP 8–12 engineer-weeks; detailed assumptions, architecture and cost scenarios included. No editor dependencies installed.

No pushes, PR updates, merges or deployments. Final production preview is running on localhost:3000 (session 47628). Firecrawl local environment name corrected without logging/changing its secret; `.env` remains ignored. Nine existing production API/authorization check groups also pass. Previous release acceptance restrictions below remain in force.

## Active Fix — Published blocks missing on public profile

- [x] Correct public page wiring: pass its published local block state to the stateless renderer instead of an empty array; preserve citation IDs before ordering. Also distinguish full IPFS record pointers from inline JSON containing image/PDF/rich-text IPFS asset references in public/Studio loaders. No chain data changed.
- [x] Real public route/component regression checks render all five 0xsamy.base.eth blocks with matching anchors at 1440/390, zero console errors/overflow; actual production phone screenshot confirms visible content. 108/108 tests, type-check, production build and nine production-server API/route groups pass. QA wrappers removed and excluded from production; final preview restarted on localhost:3000. No pushes or chain writes. [Evidence](tasks/published-blocks-public-rendering.md).

## Active Fix — Recover draft publication conflict

- [x] Reproduce and correct recovered-draft false conflicts: track the social index, separate exact write-target and inherited legacy baselines, and refresh/check the resolver before publication. Preserve genuine changes on both sources; sanitize RPC failures.
- [x] Verify 105/105 tests, type-check, production build and nine production-server route/API groups. Browser recovery → publish-preflight passes at 1440/390 with zero errors/overflow. Read-only Base checks reproduce the old false conflict on basetree.base.eth and 0xsamy.base.eth and pass with corrected baselines. Temporary QA routes removed; corrected production preview restarted at localhost:3000. No pushes or chain transactions.
- [x] Owner retried and reported saving successfully; subsequent public-rendering failure is corrected above. Wallet transaction/receipt was not independently submitted by this agent. [Fix evidence](tasks/recovered-draft-publication-conflict.md).

## Active Implementation — Studio Tasks 08–11 (Local Only)

User instruction: do not push anything until the complete implementation is finished. No pushes, PR updates, merges or deployments during this work.

- [x] Local Task 08 implementation and gates: visual canvas/inspector, searchable insertion, mouse/touch/keyboard sorting and cancel, move/duplicate/delete/undo, signed scoped uploads, receiving-wallet defaults, pending-upload coordination and serialized wallet publication attempts.
- [x] Local Task 09 implementation and gates: shared validated/revision-bound operations, block context, real before/after diffs, Apply/Undo, duplicate/stale rejection, Refresh/Dismiss and private draft test mode. Mock-wallet/SSE browser coverage passes; no real owner signatures were produced.
- [x] Local Task 10 implementation and gates: published-only block retrieval/citations, hidden/excluded source policy, bounded immutable caching, SSRF/DNS/redirect checks, cancellation, provider fallback deduplication and finite quota messaging. PDF extraction remains explicitly unavailable.
- [x] Local Task 11 implementation and gates: Page/Appearance/Assistant/Settings, editable starter sets, simple assistant setup with advanced utility, phone/desktop preview and mobile controls.
- [x] Task 12 local theme alignment: shared controls/dialogs, legacy editor labels/surfaces, rich-text light/dark/font support, responsive wallet chrome, controlled selects/sliders and accessible focus/targets. All 19 registered legacy editors pass desktop/mobile QA.
- [x] Add allowlisted Studio outcome counters to the existing production analytics integration; tests verify that identity, URLs, text, filenames and arbitrary payloads are discarded. No usability or business metrics are claimed.
- [x] Final local verification: **100/100 tests**, `npx tsc --noEmit`, production build and nine production-server route/API check groups pass. Builder matrix 1440/1024/768/390/320; assistant setup and mock-wallet/SSE proposal UI 1440/390; all 19 legacy editors 1440/390 (including reduced motion). Reports show zero console errors/overflow. Temporary QA routes removed and absent from the production route manifest; sitemap timestamp churn restored.
- [ ] Release acceptance: a real owner-wallet assistance/upload/publication flow and representative-owner usability sessions remain unperformed. Real public model smoke returned HTTP 429: `basetree.base.eth` already has 30/30 monthly chat usage. No billing reset/bypass, live transaction, push, PR update or deployment was performed. Keep release/push blocked until acceptance is complete.

Branch: `feat/studio-visual-builder`, local changes only. Production preview is running on `http://localhost:3000`. Verification procedure and artifacts: [studio-implementation-verification.md](tasks/studio-implementation-verification.md). Rollback: `NEXT_PUBLIC_STUDIO_LEGACY_EDITOR=true` and rebuild; both editors use the same draft adapters.

Task 07 is the verified foundation. Keep later tasks unfinished until their tests, type-check, build and route/UI checks pass. Real on-chain writes still require the owner's explicit wallet confirmation.

## Verified Local Implementation — Task 07 Studio Draft Foundation

- [x] Add lossless block registry/adapters, stable IDs, safe full-tree rich-text parsing, shared link validation and ID-based atomic operations with automated fixtures.
- [x] Integrate one canonical block list and full-profile history into the existing editor: controlled fields without per-block Save, scoped/versioned recovery/export, isolated public block rendering, fixed publication snapshots and text-record conflict detection/reload.
- [x] Authenticate owner assistance before quota consumption with content/name/chain-bound expiring per-request wallet proofs. Current manager permission and smart-wallet-capable Base signature verification are checked; Redis atomically rejects nonce replay and fails closed in production. Unique proposal IDs and signed-request status added.
- [x] Verify 57/57 tests, `npx tsc --noEmit`, production build, Studio/public profile HTTP 200, unsigned and signed-non-owner assistance HTTP 403, and live Redis replay rejection. 1440px/390px browser fixture passes recovery/input/undo/redo/ID-preserving movement/persistence/export with zero overflow or uncaught page errors. Temporary QA routes removed before build.

Task: [07-studio-draft-foundation.md](tasks/07-studio-draft-foundation.md). Branch: `feat/studio-draft-foundation`; ready for review, not deployed. Remaining real-world checks: owner-wallet/model turn and an explicitly confirmed on-chain publication. Later implementation and acceptance are tracked above. Task 08 now integrates signed uploads and visual movement.

## Completed Planning — Consumer Studio Builder & Agent Editing

- [x] Review existing block editing, ordering, upload, publishing, preview, and agent proposal paths; evidence and code-review limitations recorded in the master plan.
- [x] Write consumer interaction/design direction, tokens/type system, desktop/mobile canvas and inspector flows using frontend-design and design-taste-frontend guidance.
- [x] Define shared block/draft architecture, authenticated/revision-aware agent editing, published-only discovery, phased rollout, test gates and acceptance criteria. Tasks 07–11 registered as `planned`, with individual specs.

Planning is complete; task 07 is now implemented and verified locally. Documentation links and `git diff --check` pass; existing baseline remains 36/36 tests, `npx tsc --noEmit` exit 0, and Studio HTTP 200. No visual/mobile or authenticated wallet/agent testing performed in this review; no new product code. Branch: `docs/studio-builder-plan`. Spec: [studio-builder-and-agent-plan.md](tasks/studio-builder-and-agent-plan.md).

## Verified Task — basetree.app Canonical Domain & Release

- [x] Update canonical defaults, public links/metadata, sitemap/robots/manifest, template links, environment example, and engineering docs to `https://basetree.app`.
- [x] Verify 36/36 automated tests, `npx tsc --noEmit`, and `npm run build`; all pass. Nine local production routes/artifacts return HTTP 200; homepage canonical, agent discovery, sitemap/robots, and manifest use `basetree.app`. Public domain serves BaseTree through `www.basetree.app`. Vercel CLI cannot access the linked project/team; production environment value remains unverified. No layout changes; visual/mobile QA not performed.
- [x] Commit migration (`0c91640`) with existing Pinata fix (`70680b3`) and publish verified [release PR #19](https://github.com/sam-shariat/basetree-app/pull/19) targeting `main`; merge/release authorized by user. GitHub PR records authoritative merge/deployment status. Production Vercel environment could not be inspected with current CLI credentials.

Task spec: [basetree-app-domain.md](tasks/basetree-app-domain.md).

## Verified Task — Pinata PDF Upload Authentication

- [x] Update PDF/file and JSON uploads to Pinata's current public Files API, keep JWT server-only, and return safe, actionable configuration/authentication errors. Implemented on `fix/pinata-public-uploads`; verified with the newly configured server-only JWT.
- [x] Add automated upload handler tests for multipart requests, response mapping, invalid credentials/input, size limits, and upstream failures; `npm test` passes 35/35 and `npx tsc --noEmit` exits 0.
- [x] Restart local server with updated `.env`; verify real PDF and JSON uploads (both HTTP 200), PDF retrieval through `/api/ipfs/<cid>` (HTTP 200, `application/pdf`, all 599 bytes match), and Studio `/name/basetree.base.eth` (HTTP 200). PDF CID: `bafkreierfhrvsk6xit3tctbb3tkavqcsilsomvffh4auow7kxq2bc3qvwu`. No UI/layout changes; visual/mobile QA and wallet-connected Studio interaction were not performed. Pinata fix committed as `70680b3`; release tracked in PR #19. Production upload not re-tested.

Task spec: [pinata-public-uploads.md](tasks/pinata-public-uploads.md).

## Production Infrastructure (Live)

- **Vercel Production:** `https://basetree-app-iota.vercel.app` (project `venom-ids-projects/basetree-app`, Node 22.x, Next.js 15.5.29, Vercel Web Analytics enabled & active via `@vercel/analytics@2.0.1`).
- **Upstash Redis (`basetree-prod`, `us-east-1`, TLS):** Connected via `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` for durable BaseTree Pro subscriptions, monthly AI metering, and private Deal Desk webhooks & Inboxes.
- **BaseTree Pro Treasury:** `0xFcB40C86f4C23fe9883f820B06c66a96a4b315A5` (`NEXT_PUBLIC_BASETREE_TREASURY_ADDRESS`).
- **Base Builder Code:** `bc_5fe0nhow` (`NEXT_PUBLIC_BASE_BUILDER_CODE`), verified live on-chain in Base Mainnet Basename registration tx `0x0be44547885cc2e4007b1c6aeceb552910ea0ec95543e5ee3624b67dc1104c32`.

## Completed Polish & Telemetry

- [x] Install `@vercel/analytics` (`2.0.1`) and mount `<Analytics />` (`@vercel/analytics/next`) in `pages/_app.tsx`; verified `npx tsc --noEmit`, `yarn test` (29/29), and `yarn build`.
- [x] Merged PR #17 to `main`, deployed `dpl_AYbbqFxrs1dQjmXa3cjMsPYKekFu` to Vercel production (`https://basetree-app-iota.vercel.app`), and verified all production pages, APIs, Upstash Redis, and `/_vercel/insights/script.js` return `HTTP 200`.

## Active Task — Base Grant Roadmap Complete (Tasks 01, 02, 03, 05, 06 Done; Task 04 Deferred)

_All 5 active Base Grant Roadmap tasks are implemented, automated-tested (29/29 passing), live-verified, and merged cleanly into `main`. BaseTree Pro treasury updated to `0xFcB40C86f4C23fe9883f820B06c66a96a4b315A5`._

## Active Base Grant Roadmap

- [x] **Task 01 — Every Basename = Discoverable Agent (`agent.json`, MCP, `llms.txt`) + Studio AI & Skills Tab Polish** → [docs/tasks/01-basename-agent-endpoints-a2a-mcp-llms.md](tasks/01-basename-agent-endpoints-a2a-mcp-llms.md)
  - [x] Extracted shared `loadProfileSnapshot` into `core/lib/ai/profileSnapshot.ts` and reused across `/api/ai/chat`, A2A, MCP, and `llms.txt`.
  - [x] Built A2A Agent Card (`core/lib/ai/agentCard.ts`, `GET /api/agent/[name]/agent.json`, `GET /.well-known/agent.json`).
  - [x] Built read-only per-Basename MCP JSON-RPC 2.0 server (`core/lib/ai/mcpServer.ts`, `POST /api/agent/[name]/mcp`) with IP rate limiting & zero write tools (`-32601` fail-closed).
  - [x] Built structured `llms.txt` (`core/lib/ai/llmsTxt.ts`, `GET /api/agent/[name]/llms.txt`, Next rewrite `/:name/llms.txt`).
  - [x] Polished Studio `ManageAiAgent.tsx` (Agent Discovery & Endpoints card with copy/preview modal + on-chain vs IPFS payload budget badge), `ManageSkills.tsx` (Obsidian `--bt-*` redesign), and `AiAssistant.tsx` (`agent.json` / `llms.txt` header pills).
  - [x] Added 7 automated tests (`agentCard.test.ts`, `mcpServer.test.ts`, `llmsTxt.test.ts`), passed `npx tsc --noEmit` + `yarn test`, and live-verified all endpoints & routes (`HTTP 200`).
- [x] **Task 02 — `x402` Paid Agent Skills & Base USDC Micropayment Gating + Studio Skill Pricing Polish** → [docs/tasks/02-x402-paid-agent-skills.md](tasks/02-x402-paid-agent-skills.md)
  - [x] Polished `components/Profile/SwapToPayPanel.tsx`: replaced 5 chain buttons with a clean Chain `<Select>` dropdown + `<ChainLogo />` and clearer From/To hierarchy.
  - [x] Built `core/lib/x402/index.ts` (`buildX402Challenge`, `encodeX402ChallengeHeader`, `extractX402PaymentTxHash`, fail-closed Base Mainnet USDC `Transfer` log receipt verifier + `X402ReplayGuard`).
  - [x] Extended `core/lib/ai/config.ts` & `catalog.ts` with validated `x402Enabled` / `priceUsdc` fields, enforced `HTTP 402` + `X-PAYMENT-REQUIRED` in `pages/api/ai/chat.ts`, and advertised `x402` skill pricing in `agent.json` and MCP `list_skills`.
  - [x] Built `components/Profile/X402UnlockCard.tsx` (on-chain `decimals()` verified Base USDC transfer + ERC-8021 `bc_5fe0nhow` + automatic skill unlock re-stream in `AiAssistant.tsx`), added `402 · $X.XX USDC` badges in `ChatSkillsMenu.tsx`, and added per-skill x402 pricing controls & direct payout preview in Studio `ManageAiAgent.tsx`.
  - [x] Added 5 new automated tests (`x402.test.ts`, `config-x402.test.ts` — 20/20 total passing), passed `npx tsc --noEmit`, and live-verified `HTTP 402` challenge, fail-closed rejection, and `0xsamy.base.eth` live routes (`HTTP 200`).
- [x] **Task 03 — Autonomous Cross-Token Swap-to-Pay & Native Basename Minting (`/app` + Chat, 0% Fee)** → [docs/tasks/03-autonomous-swap-pay-and-basename-mint.md](tasks/03-autonomous-swap-pay-and-basename-mint.md)
  - [x] Updated `core/utils/contractAddresses.ts`, `core/lib/ens.ts` (`getBasenameResolver` with legacy fallback), and `pages/name/[name].tsx` for Base Mainnet `UpgradeableRegistrarController` (`0xa7d2607c6BD39Ae9521e514026CBB078405Ab322`) and `UpgradeableL2Resolver` (`0x426fA03fB86E510d0Dd9F70335Cf102a98b10875`); verified both `register()` and `multicallWithNodeCheck()` via live Base Mainnet `simulateContract`.
  - [x] Built `core/lib/basenames/registrar.ts` and `GET /api/basenames/check` with 0% fee markup, Chainlink Base ETH/USD pricing, and 9-field `RegisterRequest` calldata builder.
  - [x] Built `core/lib/payments/swapQuote.ts` and `POST /api/payments/swap-quote` with LI.FI Diamond router allowlist, slippage ceiling (`0.5%` default, `3%` max), on-chain `decimals()` check, and verified recipient enforcement.
  - [x] Built shared `components/claiming/RegisterBasenameCard.tsx` and upgraded `/app` (`components/sections/ClaimSection.tsx`) with 1–5y duration picker, primary-name toggle, atomic BaseTree profile init, ERC-8021 `bc_5fe0nhow` suffix, and instant Studio handoff.
  - [x] Built `components/Profile/SwapToPayPanel.tsx`, added `Wallet | Swap | QR` toggle & insufficient-balance swap CTA to `PaymentModalContent.tsx`, added `prepare_swap_payment` + `check_basename_availability` tools & inline cards (`ChatBlockCards.tsx`), and added Hero showcase prompt chips (`HeroSection.tsx`).
  - [x] Added 7 new automated tests (`registrar.test.ts`, `swapQuote.test.ts` — 14/14 total passing), passed `npx tsc --noEmit`, and live-verified `/api/basenames/check`, `/api/payments/swap-quote`, `/api/ai/chat`, and all page routes (`HTTP 200`).
- [ ] **Task 04 — Base Mini App (Farcaster Mini App — deferred) & Optional Gasless Studio Saves (Coinbase Paymaster)** → [docs/tasks/04-base-mini-app-and-paymaster-gasless.md](tasks/04-base-mini-app-and-paymaster-gasless.md) _(deferred)_
- [x] **Task 05 — Verified Agent-to-Agent Intros & Inbound "Hire / Collaborate" Deal Desk** → [docs/tasks/05-verified-agent-intros-and-deal-desk.md](tasks/05-verified-agent-intros-and-deal-desk.md)
  - [x] Updated `DEFAULT_BASETREE_TREASURY` in `core/lib/billing/plans.ts` to `0xFcB40C86f4C23fe9883f820B06c66a96a4b315A5`.
  - [x] Built `core/lib/ai/dealDesk.ts` (strict non-sensitive public config schema stripping any webhook/secret fields, brief sanitizer, EIP-191 owner auth verifier, Discord/Slack/JSON webhook formatter) & `core/lib/ai/dealDeskStore.ts` (pluggable KV/file/memory private destination + inbox store).
  - [x] Built `pages/api/ai/deal-desk/destination.ts` (masked GET + EIP-191 owner-signed save/test/clear/inbox POST with SSRF guard) and `pages/api/ai/deal-desk/submit.ts` (rate-limited, Base wallet footprint enrichment, optional `x402` Base USDC deposit verification, private inbox + webhook delivery).
  - [x] Added `prepare_intro_request` tool + `/hire` skill, inline `DealBriefCard.tsx`, and Studio `ManageDealDesk.tsx` (categories, anti-spam x402 deposit, off-chain webhook setup with Test Notification, and signed Private Inbox viewer).
  - [x] Added 4 new automated tests (`dealDesk.test.ts` — 29/29 total passing), passed `npx tsc --noEmit`, and live-verified Deal Desk endpoints, Pro treasury, and all routes (`HTTP 200`).
- [x] **Task 06 — BaseTree Pro Subscriptions (Base USDC) & Free Tier AI Metering (`30 msgs/mo`)** → [docs/tasks/06-pro-subscriptions-and-ai-metering.md](tasks/06-pro-subscriptions-and-ai-metering.md)
  - [x] Built `core/lib/billing/plans.ts` (`FREE_MONTHLY_CHAT_LIMIT = 30`, `FREE_COPILOT_LIMIT = 3`, `FREE_CUSTOM_SKILLS_LIMIT = 1`, `PRO_MONTHLY_USDC = "9.00"`, `PRO_ANNUAL_USDC = "79.00"`, `BASENAME_REGISTRATION_MARKUP_BPS = 0`) & `core/lib/billing/usage.ts` (pluggable KV/file/memory store + fail-closed Base USDC receipt verifier with replay guard).
  - [x] Built `GET /api/billing/status` & `POST /api/billing/activate`, and enforced Free tier monthly limits in `pages/api/ai/chat.ts` (`30/mo`, bypassing for verified x402 paid skills) and `pages/api/ai/studio-assist.ts` (`3/mo`).
  - [x] Built `components/manage/ManageProBanner.tsx` (live monthly usage meter + 1-click Base USDC Pro checkout modal with ERC-8021 `bc_5fe0nhow` suffix) and wired clean quota banners into `ManageAiAgent.tsx`, `StudioAiCopilot.tsx`, and `AiAssistant.tsx`.
  - [x] Added 5 new automated tests (`plans.test.ts`, `activate.test.ts` — 25/25 total passing), passed `npx tsc --noEmit`, and live-verified `/api/billing/status`, `/api/billing/activate`, and all routes (`HTTP 200`).

---

## Completed Milestones (2026-12-08 → 2026-12-09)

- [x] **Wallet & Base Infrastructure**: Removed Thirdweb and RainbowKit completely; migrated to Coinbase OnchainKit (`@coinbase/onchainkit@0.38.19`) + `wagmi` v2 + `viem` v2 with `withSilentReconnect` (zero Base Account refresh popup), ERC-8021 Base Builder Code (`bc_5fe0nhow`) attached to all Base writes (`core/lib/builderCode.ts`), direct Base L2Resolver reads (`core/lib/ens.ts`), and Next.js upgraded to `15.5.29`.
- [x] **AI-First Basename Agent Platform**: Ported Setova's Gemini multi-key failover pool (`core/lib/ai/geminiKeyPool.ts`) + 2026 model ladder (`core/lib/ai/providers.ts`), signed DeBank portfolio engine (`core/lib/ai/debank.ts`), live DuckDuckGo web search via `impit`, 11 server-side tools (`core/lib/ai/tools/`), 5-chain EVM + X/Farcaster + GitHub activity digest (`core/lib/ai/activity.ts`), Markdown chat rendering (`ChatMarkdown.tsx`), interactive inline block cards (`ChatBlockCards.tsx`), slash skills menu (`ChatSkillsMenu.tsx`), Homepage Hero live Basename AI console, and Studio AI Profile Builder Copilot drawer (`StudioAiCopilot.tsx` + `/api/ai/studio-assist`).
- [x] **Any-Token Multichain Payments, Logos & Setova QR**: Built LI.FI + Jupiter token search (`core/lib/tokens/search.ts`, `/api/tokens/search`), on-chain `decimals()` verified ERC-20 transfers across 5 EVM chains + Solana Pay + Bitcoin BIP-21 (`PaymentModalContent.tsx`), ported Setova's `TokenLogo`/`ChainLogo`/`CoinDefs` + `/api/coin-logo/[symbol]` + `/api/token-logo/[chainId]/[address]`, and built Setova-style dot-matrix `<BaseTreeQrCode />` with centered BaseTree mark.
- [x] **Studio Overhaul, Theme Defaults & Cleanup**: Flattened Studio `Design` tab with 5 one-click Theme Presets + modern fonts (`Space Grotesk`, `Inter`, `DM Sans`, `Space Mono`) + new button styles (`soft`, `glass`, `minimal`); added `ManageReceivingWallets.tsx` (`xyz.basetree.wallets`); switched default Basename theme to Obsidian Base; moved AI Assistant above OnChain Score and hid 0-score widgets; fixed Hero chat auto-scrolling the window; made landing footer mobile-friendly; removed expired `basetree.xyz` references in favor of `NEXT_PUBLIC_SITE_URL` (`https://basetree.app`).
- [x] **Verification**: `npx tsc --noEmit` (`0` errors); `HTTP 200` on `/`, `/basetree.base.eth`, `/jesse.base.eth`, `/name/basetree.base.eth`, `/names`; live verification of `/api/tokens/search`, `/api/coin-logo/AERO`, `/api/token-logo/8453/...`, `/api/ai/chat` (USDT checkout + multi-source activity digest), and `/api/ai/studio-assist`.

Review checkpoint: [draft PR #20](https://github.com/sam-shariat/basetree-app/pull/20), not merged or deployed. Follow-up review hardened late load/publication callbacks so a switched account/domain cannot receive another scope's results or errors.
