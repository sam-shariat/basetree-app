# 19 — Phase 3: Homepage CRO, AI-SEO & Studio Polish

Status: verified_local. Local changes only.

## Scope
Improve conversion clarity, AI search citability, and Studio maintainability without altering core wallet custody or builder code boundaries:
1. Homepage CRO: unified Basename search/availability/action bar in `HeroSection.tsx`, transparent Free vs. BaseTree Pro comparison section sourced from `core/lib/billing/plans.ts` in `FeaturesSection.tsx` (removing contradictory copy), updated `Header.tsx` links, clean `pages/index.tsx` metadata (`summary_large_image`) without commented legacy JSX.
2. AI-SEO root endpoints: `/llms.txt`, `/pricing.md`, and validated JSON-LD (`SoftwareApplication`, `Organization`, `FAQPage` on `/`; `ProfilePage` + `Person` with `sameAs` on `pages/[name].tsx`).
3. UI/UX Studio polish: quiet inter-block insertion rails in `BlockBuilder.tsx` (reveal on hover/focus/drag), shared Studio select control for block position, `Donate.tsx` empty recipient fallback, and extracted `useStudioProfileLoader` / `useStudioPublish` hooks from `pages/name/[name].tsx`.

## Architecture
- `core/lib/ai/rootDiscovery.ts`: pure serializers for root `/llms.txt`, `/pricing.md` (derived directly from `core/lib/billing/plans.ts`), and JSON-LD builders for homepage & Basename profiles.
- `pages/api/llms-root.ts` & `pages/api/pricing-md.ts` + `next.config.js` rewrites (`/llms.txt`, `/pricing.md`).
- `core/lib/studio/useStudioLoader.ts` & `useStudioPublisher.ts` hooks preserving exact `BASE_BUILDER_DATA_SUFFIX` and `getBasenameResolver` logic.

## Required Tests
- `core/lib/ai/__tests__/rootDiscovery.test.ts`
- `npx tsc --noEmit`, `yarn test`, `yarn build`, desktop (`1440px`) + mobile (`390px`) browser verification.

## Definition of Done
Tests, type-check, build, and 1440/390 UI/route checks pass with zero horizontal overflow, console errors, or scroll jumps.
