# Published blocks missing on public profile

Status: verified_local; local only. No pushes or chain writes.

## Scope
Restore saved blocks on the public profile and add actual page-render coverage so HTTP 200 alone cannot hide a missing-content regression.

## Architecture
The public page loads published blocks into its own local state; pass that state to the stateless public Links renderer. Do not reconnect it to owner draft atoms or mutate saved data. Test the real public page component with live resolver reads through a development-only wrapper and remove that route before builds.

## Studio/UI polish
Preserve published block ordering, visibility, styles and utility. Verify desktop and phone layouts with the real profile content.

## Required Tests
Live block record inspection; real public page component shows visible published blocks and expected labels; hidden blocks remain excluded. Full tests/type-check/build, desktop/mobile browser checks and production route/API verification.

## Definition of Done
The owner's saved blocks appear on the public page without republishing. Regression coverage checks content rendering rather than route status alone. No chain write, push or deployment.

## Root cause and regression coverage
The public page loaded five blocks into its local `links` state but still passed `json={{ links: [] }}` to the stateless public renderer. It now passes the actual published state. Legacy source IDs are also assigned before order normalization, keeping page anchors identical to published retrieval citations.

The development-only `PublicProfileHarness` wraps the real public route component and SSR loader, reads live published metadata and asserts that every published block has a matching rendered anchor. It also checks actual heading/link content, console errors and overflow. This catches the empty-list call-site regression that component fixtures and HTTP 200 checks missed.

Desktop 1440px and phone 390px checks both render all five saved blocks (including the coffee button, Portfolio, Setova, BaseTree and Farcaster cast) with zero console errors/overflow. `node tests/studio-qa.mjs verify-public` passes. Screenshots: `/tmp/basetree-public-blocks-1440.png`, `/tmp/basetree-public-blocks-390.png`. Full suite passes 108/108; type-check, production build and nine production-server route/API groups pass. The corrected production preview has restarted. Saved chain data has not been changed.

## Uploaded-file record regression
The public and Studio loaders previously tested whether a record contained `ipfs://` anywhere. Inline JSON with canonical PDF/image/rich-text asset URLs could therefore be mistaken for an overflow pointer. Shared `decodePublishedRecord` now distinguishes actual pointers from inline JSON and malformed data; three unit regressions preserve nested assets and assistant instructions that mention IPFS. Public rich-text content uses the same exact-prefix distinction.

Final production screenshot of the exact user URL: `/tmp/basetree-public-blocks-production-390.png`; all five saved blocks are visible. All temporary wrappers are absent from the production route manifest, sitemap timestamp churn is restored and `git diff --check` passes. Nothing was pushed or deployed; the user only needs to refresh the public page, not republish their data.
