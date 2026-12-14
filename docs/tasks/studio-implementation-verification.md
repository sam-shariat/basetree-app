# Studio implementation — local verification

Status: verified locally, release acceptance pending. Branch `feat/studio-visual-builder`. Nothing pushed, merged or deployed during tasks 08–12.

## Scope and architecture
Tasks 08–12 implement the visual builder, shared assistant proposal pipeline, published block knowledge/runtime, consumer navigation/setup and legacy theme alignment. All editing uses the canonical stable-ID draft and full-profile history. Wallet publication is separate, serialized, revision-aware and still requires explicit wallet confirmation with the existing Base Builder suffix.

Core modules: `blocks/{model,builder,knowledge}.ts`, `studio/{draft,auth,proposals,publishGate,metrics}.ts`, `uploads/client.ts`, `ai/{runtime,providers,blockKnowledge,safePublicFetch}.ts`. UI entry points are `BlockBuilder`, `AssistantSetup`, `StudioAiCopilot`, the owner page and shared Chakra themes. The legacy editor remains available through `NEXT_PUBLIC_STUDIO_LEGACY_EDITOR=true` plus a rebuild.

## Studio/UI polish
Shared Obsidian/Base Blue controls, DM Sans/Space Grotesk/Space Mono roles, visible focus, 44px primary controls, flat inspectors and mobile sheets. Saved profile color/font choices and utility-specific previews remain available. Public rich text follows profile light/dark and font settings. All 19 registered editors remain reachable.

## Required tests and evidence
All of these passed on the final local implementation:

- `npm test`: **100/100**, including model/history/auth, atomic/stale proposals, financial-field isolation, upload scope/retry/authorization, IPFS headers/limits, source policy/cache isolation, SSRF/DNS, actual provider-loop fallback/deduplication/cancellation, publication serialization and telemetry privacy.
- `npx tsc --noEmit`: exit 0. `npm run build`: exit 0, including Next type/lint checks. Existing Farcaster deprecation and webpack cache-size warnings remain non-fatal.
- `node tests/studio-qa.mjs verify`: builder at 1440/1024/768/390/320; assistant setup at 1440/390; mock-wallet/SSE assistant editing at 1440/390; all 19 legacy editors at 1440/390. All report zero console errors/overflow. Includes mouse/touch/keyboard reorder, cancel, recovery/edit/undo/redo/export, search/insert/delete, controlled slider Undo, icon search, private-test entry, proposal diffs/Apply/Undo/stale Refresh/Dismiss and Stop. Final legacy phone run also enables reduced motion. Animated measurements are rounded to CSS pixels.
- `node --experimental-strip-types tests/studio-live.mjs`: **nine check groups** pass against `npm run start` at localhost:3000. Home, Studio and public profile return 200; malformed drafts return 400; unsigned upload/private assistance and signed non-manager assistance return 403; public draft override returns 403; MCP lists/reads permitted published content, denies unknown IDs and rejects edits; discovery documentation returns 200. No owner-model requests or chain writes in this script.
- Production route manifest excludes all temporary QA fixtures. `node tests/studio-qa.mjs clean` removed the mounted routes before build. Generated sitemap timestamps were restored; `git diff --check` passes.

Local screenshots: `/tmp/basetree-final-studio-1440.png`, `/tmp/basetree-final-studio-390.png`, `/tmp/basetree-final-legacy-390.png`, `/tmp/basetree-agent-1440.png`, `/tmp/basetree-agent-390.png`, `/tmp/basetree-assistant-1440.png`, `/tmp/basetree-assistant-390.png`. Browser reports are `/tmp/basetree-studio-qa-*.json`. These are development fixtures using the real shared components, not authenticated owner-page screenshots.

To repeat browser checks, mount fixtures with `node tests/studio-qa.mjs mount`, run the requested design skill's screenshot script on `/__studio_qa`, `/__studio_qa?view=assistant`, `/__studio_legacy_qa` and `/__studio_agent_qa`, then verify and clean. Agent UI fixtures isolate a fake wallet and mocked SSE; they cannot sign or send real transactions. Never build/commit with temporary routes mounted.

## Definition of Done and remaining acceptance

Local implementation/testing is complete. Release acceptance remains open:

- A real owner-wallet assistance/upload/publish and receipt/reload flow has not been performed. Mock wallet/provider tests do not substitute for the owner's explicit Base wallet confirmation.
- The real public model smoke request returned **HTTP 429**, because the existing profile usage is **30/30** for December 2026. Billing was not reset or bypassed. Positive live model grounding remains unverified for this implementation.
- Representative-owner usability sessions, screen-reader/real-device virtual-keyboard checks and actual onboarding success metrics have not been claimed. Outcome instrumentation only sends allowlisted counts/types/timings through the existing production analytics integration; it excludes content, names, addresses, URLs and arbitrary payloads.
- PDF parsing remains unavailable and visibly link-only. Uploads are public before page publication. The 3 MB file limit accounts for base64 transport overhead under the deployment request ceiling; document and resolver-policy retrieval use separate bounded budgets.

Keep push/release blocked until the remaining acceptance is completed with the user. No deployment, external PR update or confirmed chain write was made during this implementation.

## Follow-up — recovered draft publication
[Recovered draft conflict fix](recovered-draft-publication-conflict.md) increases the full suite to **105/105**. Type-check, production build, desktop/mobile recovery/preflight fixtures and production route/API checks pass. Live read-only Base regression reproduces the old false conflict and verifies corrected comparisons on both tested profiles. No transaction or push; real owner-wallet retry remains pending.

## Follow-up — public block rendering
[Public block rendering fix](published-blocks-public-rendering.md) reconnects the actual public page's published block state, preserves source anchors and corrects inline JSON containing canonical IPFS assets. Full suite is **108/108** with type-check/build/live API gates passing. A new real-page browser regression renders all five saved blocks at 1440/390 and matches published metadata anchors; an actual production URL screenshot confirms visible blocks. QA wrappers were cleaned before build. No data rewrite or push.
