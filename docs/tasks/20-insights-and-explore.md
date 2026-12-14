# 20 — Phase 4: Studio Agent Insights & Public `/explore` Showcase

Status: verified_local. Local changes only.

## Scope
Surface owner value and give visitors live proof of BaseTree agents before committing to Phase-2 Pro website builders:
1. Owner "Agent Insights" card in Studio (`components/studio/AgentInsightsCard.tsx`) backed by privacy-safe Redis counters (`visitor chats`, `copilot runs`, `Deal Desk leads`, `x402 skill unlocks`).
2. Public curated `/explore` showcase (`pages/explore.tsx`) highlighting live BaseTree Basename agents (`0xsamy.base.eth`, `basetree.base.eth`, `jesse.base.eth`, plus opt-in featured builders) with direct *"Open Profile"* and *"Chat"* flows.
3. Final `.env.example` documentation, `docs/HANDOFF.md`, `docs/tasks/BOARD.md`, and complete QA across build, unit tests, and desktop/mobile views.

## Architecture
- Reuse existing `BillingStore` / Redis counter helpers for safe integer telemetry (`bt:metrics:*`) and read counts in `GET /api/billing/status` & `core/lib/billing/usage.ts` (zero PII, prompts, or IP addresses stored in insights counters).
- `core/lib/explore/featured.ts`: curated starter list with live server/client snapshot loading via dynamic `getBasenameResolver`.

## Required Tests
- Privacy-safe insights aggregation test in `core/lib/billing/__tests__/usage-insights.test.ts`
- `npx tsc --noEmit`, `yarn test`, `yarn build`, live route & desktop/mobile browser QA (`1440px` / `390px`).

## Definition of Done
All Phases 1–4 deliverables checked off in `docs/HANDOFF.md`, all tests pass, production build succeeds, and live routes + desktop/mobile views pass with zero console errors or overflow.
