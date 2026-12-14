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

Planning: **complete**; implementation: **tasks 07–12 verified locally, release acceptance pending**. [Review and master plan](./studio-builder-and-agent-plan.md). Owner-wallet/usability acceptance and the quota-blocked live model check remain open; no new remote changes.

| # | Task | Priority | Status | Depends on | Spec |
|---|---|---|---|---|---|
| 07 | Shared block model, draft recovery/history and owner assistance authorization | P0 | `verified_local` | — | [07](./07-studio-draft-foundation.md) |
| 08 | Visual canvas, accessible drag/drop, inspector, uploads and publishing | P1 | `verified_local` | 07 | [08](./08-studio-visual-builder.md) |
| 09 | Typed agent block proposals, visual review, Apply and undo | P1 | `verified_local` | 07, 08 | [09](./09-studio-agent-block-editing.md) |
| 10 | Published block knowledge, capability presets and runtime reliability | P1 | `verified_local` | 07; integrate after 09 | [10](./10-agent-block-knowledge-runtime.md) |
| 11 | Consumer navigation, onboarding, mobile/accessibility QA and staged rollout | P1 | `verified_local` | 08–10 | [11](./11-consumer-studio-polish.md) |

## Task Execution Checklist (Per Task)

Additional UI work: **12 — Legacy UI theme alignment** — `verified_local`; [spec](./12-ui-theme-alignment.md). User requested consistency across older components; shared controls and utility dialogs are included. Local only.

Additional maintenance: **basetree.app canonical domain & release** — `done`; [spec](./basetree-app-domain.md), [release PR #19](https://github.com/sam-shariat/basetree-app/pull/19). Code/build/local API verification complete; production URL override remains unverified.

Additional maintenance: **Pinata PDF upload authentication / public Files API** — `done`; [spec](./pinata-public-uploads.md). Real PDF/JSON uploads and PDF byte-for-byte gateway retrieval pass with server-only `PINATA_JWT`; committed as `70680b3`, release tracked in PR #19; production verification pending.

1. Move status in this table from `planned` → `in_progress` and add sub-steps to `docs/HANDOFF.md`.
2. Build core logic + UI + polish on related Studio/Profile sections.
3. Add automated unit/API tests (`*.test.ts`) covering happy paths and edge/security cases.
4. Run `npx tsc --noEmit`, run the test suite, and verify live routes/endpoints on `http://localhost:3000`.
5. Update `docs/HANDOFF.md`, mark task `done` in this table, open a clean PR, and merge into `main`.

Studio tasks 08–12 are locally verified, with [full evidence and remaining release acceptance](./studio-implementation-verification.md). Real owner-wallet publication/usability checks remain pending and the public model smoke is quota-blocked (30/30). No new push, PR update, merge or deployment.

Active fix: **Recovered draft publication conflict** — `verified_local`; [spec](./recovered-draft-publication-conflict.md). Preserve genuine concurrent-change protection; no pushes.

Active fix: **Published blocks missing on public profile** — `verified_local`; [spec](./published-blocks-public-rendering.md). Check real rendered content; no pushes.

## Activity, conversation and Pro research

| # | Task | Status | Spec |
|---|---|---|---|
| 13 | Verified recent activity | `verified_local` | [13](./13-recent-activity.md) |
| 14 | Wider, simpler conversation UI | `verified_local` | [14](./14-conversation-ui.md) |
| 15 | Private payment feasibility | `research_complete` | [15](./15-private-payments.md) |
| 16 | Pro website editor research | `research_complete` | [16](./16-pro-website-editor.md) |

## Product Quality, Firecrawl & Growth Phases (1–4)

| # | Task | Priority | Status | Spec |
|---|---|---|---|---|
| 17 | Phase 1: Base NFTs, X recent posts & Hero quota/resolver fixes | P0 | `verified_local` | [17](./17-nft-x-hero-fixes.md) |
| 18 | Phase 2: Firecrawl web search, link reading, Studio URL import & opt-in PDF knowledge | P1 | `verified_local` | [18](./18-firecrawl-web-copilot-pdf.md) |
| 19 | Phase 3: Homepage CRO, AI-SEO (`/llms.txt`, `/pricing.md`, JSON-LD) & Studio polish | P1 | `verified_local` | [19](./19-cro-ai-seo-studio-polish.md) |
| 20 | Phase 4: Studio Agent Insights & Public `/explore` showcase | P2 | `verified_local` | [20](./20-insights-and-explore.md) |
| 21 | 30-day activity window fallback (last 10 socials), prominent Deal Desk Inbox & x402 / Skills UX | P1 | `done` | [21](./21-social-fallback-dealdesk-x402-ux.md) |
| 22 | Categorized collapsible Studio sections, default-on Requests Inbox & browser notifications | P1 | `done` | [22](./22-collapsible-studio-and-inbox-notifications.md) |

## Next Roadmap — Growth, Referrals & Studio UX Polish

| # | Task | Priority | Status | Spec |
|---|---|---|---|---|
| 23 | Referral program & rollover AI message credit system (`+50` / `+30` credits, anti-Sybil) | P1 | `done` | [23](./23-referral-and-ai-credits.md) |
| 24 | Growth playbook: `.base.eth` X bio discovery + `$10` X Developer compliant outreach | P1 | `planned` | [24](./24-growth-x-basename-outreach.md) |
| 25 | Studio UI/UX polish: compact draft bar, preview-parity `Page` tab & animated block previews | P1 | `done` | [25](./25-studio-page-tab-ux-polish.md) |
| 26 | First-time Studio onboarding wizard (5-step split live preview + role presets + compact re-open trigger) | P1 | `done` | [26](./26-first-time-studio-wizard.md) |
