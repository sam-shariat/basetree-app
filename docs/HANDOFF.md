# Handoff — BaseTree

## Active Base Grant Roadmap (Planned — Execute One by One)

- [ ] **Task 01 — Every Basename = Discoverable Agent (`agent.json`, MCP, `llms.txt`) + Studio AI & Skills Tab Polish** → [docs/tasks/01-basename-agent-endpoints-a2a-mcp-llms.md](tasks/01-basename-agent-endpoints-a2a-mcp-llms.md)
- [ ] **Task 02 — `x402` Paid Agent Skills & Base USDC Micropayment Gating + Studio Skill Pricing Polish** → [docs/tasks/02-x402-paid-agent-skills.md](tasks/02-x402-paid-agent-skills.md)
- [ ] **Task 03 — Autonomous Cross-Token Swap-to-Pay & Inline Basename Minting in Chat** → [docs/tasks/03-autonomous-swap-pay-and-basename-mint.md](tasks/03-autonomous-swap-pay-and-basename-mint.md)
- [ ] **Task 04 — Base Mini App (Farcaster Mini App) & Gasless Smart Wallet Saves (Coinbase Paymaster)** → [docs/tasks/04-base-mini-app-and-paymaster-gasless.md](tasks/04-base-mini-app-and-paymaster-gasless.md)
- [ ] **Task 05 — Verified Agent-to-Agent Intros & Inbound "Hire / Collaborate" Deal Desk** → [docs/tasks/05-verified-agent-intros-and-deal-desk.md](tasks/05-verified-agent-intros-and-deal-desk.md)

---

## Completed Milestones (2026-12-08 → 2026-12-09)

- [x] **Wallet & Base Infrastructure**: Removed Thirdweb and RainbowKit completely; migrated to Coinbase OnchainKit (`@coinbase/onchainkit@0.38.19`) + `wagmi` v2 + `viem` v2 with `withSilentReconnect` (zero Base Account refresh popup), ERC-8021 Base Builder Code (`bc_5fe0nhow`) attached to all Base writes (`core/lib/builderCode.ts`), direct Base L2Resolver reads (`core/lib/ens.ts`), and Next.js upgraded to `15.5.29`.
- [x] **AI-First Basename Agent Platform**: Ported Setova's Gemini multi-key failover pool (`core/lib/ai/geminiKeyPool.ts`) + 2026 model ladder (`core/lib/ai/providers.ts`), signed DeBank portfolio engine (`core/lib/ai/debank.ts`), live DuckDuckGo web search via `impit`, 11 server-side tools (`core/lib/ai/tools/`), 5-chain EVM + X/Farcaster + GitHub activity digest (`core/lib/ai/activity.ts`), Markdown chat rendering (`ChatMarkdown.tsx`), interactive inline block cards (`ChatBlockCards.tsx`), slash skills menu (`ChatSkillsMenu.tsx`), Homepage Hero live Basename AI console, and Studio AI Profile Builder Copilot drawer (`StudioAiCopilot.tsx` + `/api/ai/studio-assist`).
- [x] **Any-Token Multichain Payments, Logos & Setova QR**: Built LI.FI + Jupiter token search (`core/lib/tokens/search.ts`, `/api/tokens/search`), on-chain `decimals()` verified ERC-20 transfers across 5 EVM chains + Solana Pay + Bitcoin BIP-21 (`PaymentModalContent.tsx`), ported Setova's `TokenLogo`/`ChainLogo`/`CoinDefs` + `/api/coin-logo/[symbol]` + `/api/token-logo/[chainId]/[address]`, and built Setova-style dot-matrix `<BaseTreeQrCode />` with centered BaseTree mark.
- [x] **Studio Overhaul, Theme Defaults & Cleanup**: Flattened Studio `Design` tab with 5 one-click Theme Presets + modern fonts (`Space Grotesk`, `Inter`, `DM Sans`, `Space Mono`) + new button styles (`soft`, `glass`, `minimal`); added `ManageReceivingWallets.tsx` (`xyz.basetree.wallets`); switched default Basename theme to Obsidian Base; moved AI Assistant above OnChain Score and hid 0-score widgets; fixed Hero chat auto-scrolling the window; made landing footer mobile-friendly; removed expired `basetree.xyz` references in favor of `NEXT_PUBLIC_SITE_URL` (`https://basetree.online`).
- [x] **Verification**: `npx tsc --noEmit` (`0` errors); `HTTP 200` on `/`, `/basetree.base.eth`, `/jesse.base.eth`, `/name/basetree.base.eth`, `/names`; live verification of `/api/tokens/search`, `/api/coin-logo/AERO`, `/api/token-logo/8453/...`, `/api/ai/chat` (USDT checkout + multi-source activity digest), and `/api/ai/studio-assist`.
