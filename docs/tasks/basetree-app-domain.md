# basetree.app canonical domain

## Scope
Replace the previous web origin with the newly purchased `https://basetree.app`, then release this migration and the verified Pinata upload fix to `main` as requested.

## Architecture
Preserve `NEXT_PUBLIC_SITE_URL` overrides and the existing `SITE_URL`/`SITE_URL_SHORT` exports. Update defaults in site metadata, agent discovery/llms, sitemap configuration, public artifacts, and package metadata. Derive profile template links from `SITE_URL`. Preserve on-chain `xyz.basetree.*` record keys, which are identifiers rather than web URLs.

## Studio/UI Polish
Existing share links, QR targets, Studio URLs, and SEO metadata inherit the canonical origin. No layout or interaction redesign.

## Required Tests
Run automated suite, `npx tsc --noEmit`, and production build. Verify local home/Studio routes, canonical links, discovery endpoints, robots, sitemap, and manifest use the new origin. Inspect the intended Vercel project/domain and production environment names without printing secrets.

## Definition of Done
All relevant checks pass; domain links updated; changes committed and pushed safely to remote `main`, with deployment/domain status recorded honestly.

## Status
Implementation complete and verified locally. Domain migration commit `0c91640` and Pinata fix `70680b3` are published through [release PR #19](https://github.com/sam-shariat/basetree-app/pull/19) targeting `main`. User authorized merging/pushing the release. GitHub records authoritative merge and deployment status.

Validation: 36/36 tests pass, `npx tsc --noEmit` exits 0, production build and sitemap generation pass. Nine production routes/artifacts on localhost:3000 return HTTP 200: `/`, `/app`, `/names`, `/name/basetree.base.eth`, `/robots.txt`, `/sitemap.xml`, `/sitemap-0.xml`, `/manifest.json`, and `/.well-known/agent.json`. Homepage canonical metadata, discovery URL, manifest and sitemap/robots use the new origin. No UI/layout changes; visual/mobile QA not performed.

Public `https://basetree.app` redirects to `https://www.basetree.app/` and serves BaseTree. Before release, public metadata still uses the previous domain. Vercel CLI cannot retrieve the linked project and its documented scope is inaccessible; no project relinking or remote settings changes were made. User was asked to set `NEXT_PUBLIC_SITE_URL=https://basetree.app` in Vercel Production. Production verification remains subject to deployment and this override.
