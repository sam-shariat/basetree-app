# BaseTree Task Board — Base Grant Roadmap

Tracks the 5 AI-native Base Grant features + related Studio polish tasks. Execute sequentially; each task ships on its own branch/PR with automated tests, live verification, and a `docs/HANDOFF.md` update.

| # | Task | Priority | Status | Grant Pillar | Spec |
|---|---|---|---|---|---|
| 01 | **Basename Agent Endpoints (`agent.json`, MCP, `llms.txt`) + Studio Skills & AI Tab Polish** | P0 | `done` | Agentic Infrastructure / Open Standards | [01-basename-agent-endpoints-a2a-mcp-llms.md](./01-basename-agent-endpoints-a2a-mcp-llms.md) |
| 02 | **`x402` Paid Agent Skills & Base USDC Micropayment Gating + Skill Pricing UX** | P0 | `done` | `x402` Standard + Base Tx Volume + Builder Code | [02-x402-paid-agent-skills.md](./02-x402-paid-agent-skills.md) |
| 03 | **Autonomous Cross-Token Swap-to-Pay & Native Basename Minting (`/app` + Chat, 0% Fee)** | P1 | `done` | Base Liquidity + OnchainKit + Basename Growth | [03-autonomous-swap-pay-and-basename-mint.md](./03-autonomous-swap-pay-and-basename-mint.md) |
| 04 | **Base Mini App (Farcaster Mini App — deferred) & Optional Gasless Studio Saves (CDP Paymaster)** | P2 | `deferred` | Base App Distribution + Smart Wallet UX | [04-base-mini-app-and-paymaster-gasless.md](./04-base-mini-app-and-paymaster-gasless.md) |
| 05 | **Verified Agent-to-Agent Intros & Inbound Deal Desk** | P2 | `done` | Real-World Builder Utility + Reputation | [05-verified-agent-intros-and-deal-desk.md](./05-verified-agent-intros-and-deal-desk.md) |
| 06 | **BaseTree Pro Subscriptions (Base USDC) & Free Tier AI Metering (`30 msgs/mo`)** | P1 | `done` | Sustainable On-Chain Revenue + Builder Code | [06-pro-subscriptions-and-ai-metering.md](./06-pro-subscriptions-and-ai-metering.md) |

## Consumer Studio & Agent Roadmap

Planning: **complete**; implementation: **task 07 verified locally; tasks 08–11 planned**. [Review and master plan](./studio-builder-and-agent-plan.md). These are planned implementation tasks, separate from the completed grant roadmap.

| # | Task | Priority | Status | Depends on | Spec |
|---|---|---|---|---|---|
| 07 | Shared block model, draft recovery/history and owner assistance authorization | P0 | `verified_local` | — | [07](./07-studio-draft-foundation.md) |
| 08 | Visual canvas, accessible drag/drop, inspector, uploads and publishing | P1 | `planned` | 07 | [08](./08-studio-visual-builder.md) |
| 09 | Typed agent block proposals, visual review, Apply and undo | P1 | `planned` | 07, 08 | [09](./09-studio-agent-block-editing.md) |
| 10 | Published block knowledge, capability presets and runtime reliability | P1 | `planned` | 07; integrate after 09 | [10](./10-agent-block-knowledge-runtime.md) |
| 11 | Consumer navigation, onboarding, mobile/accessibility QA and staged rollout | P1 | `planned` | 08–10 | [11](./11-consumer-studio-polish.md) |

## Task Execution Checklist (Per Task)

Additional maintenance: **basetree.app canonical domain & release** — `done`; [spec](./basetree-app-domain.md), [release PR #19](https://github.com/sam-shariat/basetree-app/pull/19). Code/build/local API verification complete; production URL override remains unverified.

Additional maintenance: **Pinata PDF upload authentication / public Files API** — `done`; [spec](./pinata-public-uploads.md). Real PDF/JSON uploads and PDF byte-for-byte gateway retrieval pass with server-only `PINATA_JWT`; committed as `70680b3`, release tracked in PR #19; production verification pending.

1. Move status in this table from `planned` → `in_progress` and add sub-steps to `docs/HANDOFF.md`.
2. Build core logic + UI + polish on related Studio/Profile sections.
3. Add automated unit/API tests (`*.test.ts`) covering happy paths and edge/security cases.
4. Run `npx tsc --noEmit`, run the test suite, and verify live routes/endpoints on `http://localhost:3000`.
5. Update `docs/HANDOFF.md`, mark task `done` in this table, open a clean PR, and merge into `main`.
