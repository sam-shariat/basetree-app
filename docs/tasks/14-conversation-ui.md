# 14 — Conversation UI

Status: verified_local. Local changes only.

## Scope
Widen desktop conversation; preserve mobile fit and inner transcript scrolling. Place machine-readable links in accessible secondary controls.

## Architecture
Reuse existing assistant state, streaming and cancellation. An Agent details menu exposes agent.json and llms.txt on mobile and desktop.

## Studio/UI Polish
Obsidian/Base Blue tokens; clear heading; 40–44px controls; no fake presence indicator. Desktop maximum width 960px; responsive mobile viewport height.

## Required Tests
Desktop/mobile conversation and menu interaction, no overflow/errors/scroll jumps, route/API checks, unit suite and type-check.

## Definition of Done
All gates pass; local only.

## Verification

Real `AiAssistant` and activity-card components tested using a development-only deterministic SSE fixture. Desktop 1440×900 and mobile 390×844: 960px desktop dialog, responsive mobile fit, empty/nonempty tabs, readable dates, availability labels, details-menu endpoint links and no horizontal overflow, console errors or page scroll jumps. Fixed automatic tab selection that previously prevented selecting an empty tab. Only the transcript scrolls.

Artifacts: `/tmp/basetree-activity-1440.png`, `/tmp/basetree-activity-390.png`; reports `/tmp/basetree-studio-qa-activity-{1440,390}.json`. Screenshots visually inspected. `tests/fixtures/ActivityChatHarness.tsx` is mounted/removed by the existing QA script; no temporary QA routes in production. Provider/model streaming was mocked for browser checks; actual read-only tool execution is covered separately through MCP.

Final gates: 116/116 automated tests, type-check and production build pass. `tests/activity-live.mjs` verifies the final production MCP tool and profile/discovery routes; `tests/studio-live.mjs` passes nine route/API/authorization groups. Firecrawl works through the production tool after the 12-second timeout fix (X status `none`, not `unavailable`). No chain writes, model-quota bypass, pushes or deployments. Local production preview restarted.
