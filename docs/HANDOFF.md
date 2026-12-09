# Handoff — BaseTree

## Active Task — Ready for Task 04 (Base Mini App & Gasless Paymaster) or Task 06 (BaseTree Pro)

_Tasks 01, 02, and 03 are complete and merged into `main`. Next up: Task 04 (Base Mini App & Paymaster), Task 05 (Verified Intros & Deal Desk), or Task 06 (BaseTree Pro & 30 msgs/mo Free Tier)._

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
- [ ] **Task 04 — Base Mini App (Farcaster Mini App) & Gasless Studio Saves (Coinbase Paymaster)** → [docs/tasks/04-base-mini-app-and-paymaster-gasless.md](tasks/04-base-mini-app-and-paymaster-gasless.md)
- [ ] **Task 05 — Verified Agent-to-Agent Intros & Inbound "Hire / Collaborate" Deal Desk** → [docs/tasks/05-verified-agent-intros-and-deal-desk.md](tasks/05-verified-agent-intros-and-deal-desk.md)
- [ ] **Task 06 — BaseTree Pro Subscriptions (Base USDC) & Free Tier AI Metering (`30 msgs/mo`)** → [docs/tasks/06-pro-subscriptions-and-ai-metering.md](tasks/06-pro-subscriptions-and-ai-metering.md)

---

## Completed Milestones (2026-12-08 → 2026-12-09)

- [x] **Wallet & Base Infrastructure**: Removed Thirdweb and RainbowKit completely; migrated to Coinbase OnchainKit (`@coinbase/onchainkit@0.38.19`) + `wagmi` v2 + `viem` v2 with `withSilentReconnect` (zero Base Account refresh popup), ERC-8021 Base Builder Code (`bc_5fe0nhow`) attached to all Base writes (`core/lib/builderCode.ts`), direct Base L2Resolver reads (`core/lib/ens.ts`), and Next.js upgraded to `15.5.29`.
- [x] **AI-First Basename Agent Platform**: Ported Setova's Gemini multi-key failover pool (`core/lib/ai/geminiKeyPool.ts`) + 2026 model ladder (`core/lib/ai/providers.ts`), signed DeBank portfolio engine (`core/lib/ai/debank.ts`), live DuckDuckGo web search via `impit`, 11 server-side tools (`core/lib/ai/tools/`), 5-chain EVM + X/Farcaster + GitHub activity digest (`core/lib/ai/activity.ts`), Markdown chat rendering (`ChatMarkdown.tsx`), interactive inline block cards (`ChatBlockCards.tsx`), slash skills menu (`ChatSkillsMenu.tsx`), Homepage Hero live Basename AI console, and Studio AI Profile Builder Copilot drawer (`StudioAiCopilot.tsx` + `/api/ai/studio-assist`).
- [x] **Any-Token Multichain Payments, Logos & Setova QR**: Built LI.FI + Jupiter token search (`core/lib/tokens/search.ts`, `/api/tokens/search`), on-chain `decimals()` verified ERC-20 transfers across 5 EVM chains + Solana Pay + Bitcoin BIP-21 (`PaymentModalContent.tsx`), ported Setova's `TokenLogo`/`ChainLogo`/`CoinDefs` + `/api/coin-logo/[symbol]` + `/api/token-logo/[chainId]/[address]`, and built Setova-style dot-matrix `<BaseTreeQrCode />` with centered BaseTree mark.
- [x] **Studio Overhaul, Theme Defaults & Cleanup**: Flattened Studio `Design` tab with 5 one-click Theme Presets + modern fonts (`Space Grotesk`, `Inter`, `DM Sans`, `Space Mono`) + new button styles (`soft`, `glass`, `minimal`); added `ManageReceivingWallets.tsx` (`xyz.basetree.wallets`); switched default Basename theme to Obsidian Base; moved AI Assistant above OnChain Score and hid 0-score widgets; fixed Hero chat auto-scrolling the window; made landing footer mobile-friendly; removed expired `basetree.xyz` references in favor of `NEXT_PUBLIC_SITE_URL` (`https://basetree.online`).
- [x] **Verification**: `npx tsc --noEmit` (`0` errors); `HTTP 200` on `/`, `/basetree.base.eth`, `/jesse.base.eth`, `/name/basetree.base.eth`, `/names`; live verification of `/api/tokens/search`, `/api/coin-logo/AERO`, `/api/token-logo/8453/...`, `/api/ai/chat` (USDT checkout + multi-source activity digest), and `/api/ai/studio-assist`.
