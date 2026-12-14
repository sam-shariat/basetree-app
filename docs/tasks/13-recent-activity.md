# 13 — Verified recent activity

Status: verified_local. Local changes only.

## Scope
Default to the past 30 days; support 1–90 days. Exclude stale, undated and future items. Sort across social sources. Report incomplete provider coverage without implying inactivity. Add optional server-only Firecrawl X discovery, with exact author/post checks and snowflake dates. Preserve on-chain history tooling independently.

## Architecture
Shared pure date/filter/parser policy; bounded provider requests; Etherscan errors must propagate into coverage. Existing Alchemy credentials provide a bounded incoming/outgoing value-transfer fallback across supported networks. Some feeds omit zero-value contract calls; report this limitation. Never infer a different wallet belongs to the profile. Record the address actually scanned. External content stays wrapped as untrusted data; external URLs validated. No credentials in cards or errors.

## Studio/UI Polish
Readable dates (14 Dec 26), clear time window, generous tabs, per-source availability and address provenance.

## Required Tests
Date bounds/units/invalid inputs; mixed-source sorting and deduplication; exact X URL and author checks; provider errors/empty results; Firecrawl request shape; unit suite, type-check, live MCP and desktop/mobile UI.

## Definition of Done
Tests, type-check, live route/API and desktop/mobile verification pass. Optional providers without credentials are explicitly unverified. No pushes.

## Implementation and verification

- Default 30-day window, optional integer 1–90 days; strictly exclude unknown/future/stale dates and deduplicate/sort each feed. X creation dates come from canonical post IDs rather than search index dates. Exact URL handle checks are a discovery constraint, not an independent proof of account ownership.
- Etherscan errors propagate into coverage. Alchemy uses the existing configured credentials and two bounded incoming/outgoing requests per fallback chain, with dated metadata; this feed covers external/ERC-20 value transfers, not every zero-value contract call. Live checks successfully cover Base, Ethereum, Arbitrum, Optimism and Polygon.
- Firecrawl uses one bounded five-result search per fallback, no crawls or recursive scraping. SSRF/DNS checks, cancellation, payload limits and a 12-second provider timeout apply. Search/index availability can omit recent posts. Dates are verified independently of search ordering. Provider credits apply. [Firecrawl search](https://docs.firecrawl.dev/api-reference/endpoint/search), [Alchemy transfer feed](https://www.alchemy.com/docs/data/transfers-api/transfers-endpoints/alchemy-get-asset-transfers).
- Optional Neynar chronological casts feed; author FID/hash and ISO/seconds/milliseconds normalized, with public Farcaster fallback. Neynar credentials absent locally; authenticated provider success not live-tested. [Chronological casts](https://docs.neynar.com/reference/fetch-casts-for-user), [username lookup](https://neynar.readme.io/reference/lookup-user-by-username).
- User added a local Firecrawl credential under `FIRECRAWL_API`; renamed only the variable to `FIRECRAWL_API_KEY`, preserving the secret and keeping `.env` ignored. Direct authenticated live search returned HTTP 200 / success with zero indexed results in the 30-day window. This does not establish that the account is inactive.
- Added `tests/activity-live.mjs`: checks actual MCP schema/tool, untrusted wrapper, date bounds/order, coverage and public profile/discovery routes. No model quota or chain writes.
- Unit suite: 116/116 pass; `npx tsc --noEmit` passes. Final production/provider verification recorded below after the timeout correction.

Final gates: 116/116 automated tests, type-check and production build pass. `tests/activity-live.mjs` verifies the final production MCP tool and profile/discovery routes; `tests/studio-live.mjs` passes nine route/API/authorization groups. Firecrawl works through the production tool after the 12-second timeout fix (X status `none`, not `unavailable`). No chain writes, model-quota bypass, pushes or deployments. Local production preview restarted.
