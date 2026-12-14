# 17 — Phase 1: Fix Base NFTs, X Recent Posts & Hero Quota/Resolver

Status: verified_local. Local changes only.

## Scope
Fix the three P0 live regressions and gaps surfaced during the whole-product audit:
1. Chat `"Failed to fetch Base NFTs"` (Alchemy free-tier `excludeFilters[]=SPAM` 403 + unchecked `res.json()` + unfiltered phishing NFTs in `/api/nfts` and `AddNFTAvatar`).
2. X posts missing from `"what X has been doing recently"` (X syndication 429 + Firecrawl indexing 0 results for individual status URLs).
3. Homepage Hero demo quota exhaustion (`basetree.base.eth` 429) and hardcoded legacy `PublicResolver` ignoring `UpgradeableL2Resolver` Basenames.

## Architecture
- `core/lib/nfts/spamFilter.ts`: canonical allowlist (BaseRegistrar, Basenames L2 contracts, ENS, Coinbase Verifications) evaluated before spam exclusions (`contract.isSpam`, `spamClassifications`, scam URL/airdrop/seed regexes).
- `core/lib/ai/tools/builtin.ts` (`runQueryWalletNfts`) & `pages/api/nfts.ts`: drop unsupported `excludeFilters[]=SPAM`, expand `pageSize`, check `res.ok`, fall back cleanly to OpenSea v2 when available, and filter through `filterLegitimateNfts`.
- `core/lib/ai/activityX.ts`: Upstash Redis cached (30m fresh, 2h stale) provider waterfall (`TWITTERAPI_IO_KEY` -> `APIFY_TOKEN` -> `X_BEARER_TOKEN` -> `syndication.twitter.com`), enforcing `verifiedXPost` + `<untrusted_data>`. Remove Firecrawl search from `fetchXRecentPosts`.
- `core/lib/billing/plans.ts` & `pages/api/ai/chat.ts`: showcase exempt basenames (`basetree.base.eth` + `BASETREE_SHOWCASE_NAMES` env) bypass the monthly Free message cap while retaining strict per-IP rate limiting.
- `components/sections/HeroSection.tsx`: resolve dynamic Basename resolver via `getBasenameResolver`.

## Studio / UI Polish
- Clean invalid `key?: string` prop on `components/manage/AddNFTAvatar.tsx` and render an explicit Retry error state instead of silent failure.

## Required Tests
- `core/lib/nfts/__tests__/spamFilter.test.ts`
- `core/lib/ai/__tests__/activityX.test.ts`
- `core/lib/billing/__tests__/plans.test.ts` showcase exemption test
- `npx tsc --noEmit`, `yarn test`, live `/api/nfts` + MCP/chat verification.

## Definition of Done
All automated tests and `npx tsc --noEmit` pass; live NFT lookup and Hero demo work cleanly without 403/429 errors; X provider parser, caching, and verification tests pass.
