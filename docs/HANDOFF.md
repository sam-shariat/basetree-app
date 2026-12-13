# Handoff — BaseTree

## Verified Local Implementation — Task 07 Studio Draft Foundation

- [x] Add lossless block registry/adapters, stable IDs, safe full-tree rich-text parsing, shared link validation and ID-based atomic operations with automated fixtures.
- [x] Integrate one canonical block list and full-profile history into the existing editor: controlled fields without per-block Save, scoped/versioned recovery/export, isolated public block rendering, fixed publication snapshots and text-record conflict detection/reload.
- [x] Authenticate owner assistance before quota consumption with content/name/chain-bound expiring per-request wallet proofs. Current manager permission and smart-wallet-capable Base signature verification are checked; Redis atomically rejects nonce replay and fails closed in production. Unique proposal IDs and signed-request status added.
- [x] Verify 57/57 tests, `npx tsc --noEmit`, production build, Studio/public profile HTTP 200, unsigned and signed-non-owner assistance HTTP 403, and live Redis replay rejection. 1440px/390px browser fixture passes recovery/input/undo/redo/ID-preserving movement/persistence/export with zero overflow or uncaught page errors. Temporary QA routes removed before build.

Task: [07-studio-draft-foundation.md](tasks/07-studio-draft-foundation.md). Branch: `feat/studio-draft-foundation`; ready for review, not deployed. Remaining real-world checks: owner-wallet/model turn and an explicitly confirmed on-chain publication. Pointer/touch dragging and the visual canvas are task 08; tasks 08–11 remain planned. Upload authorization is designed but not enforced until matching asset clients are integrated.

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
