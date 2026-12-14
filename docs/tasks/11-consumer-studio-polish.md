# 11 — Consumer Studio flow, onboarding and release QA

Status: P1; verified_local; release acceptance pending; depends on 08–10. Implementation is locally verified; no pushes until release acceptance is complete.

Master plan: [Consumer Studio builder and agent editing](studio-builder-and-agent-plan.md).

## Scope
- Finish Page / Appearance / Assistant / Settings navigation and task-based onboarding (About you → Add content → Preview and publish).
- Offer editable Personal page / Portfolio / Receive payments starting sets without invented claims or links.
- Make payments, skills, integrations and developer endpoints easy to discover without crowding first-use editing.
- Run representative owner usability sessions, accessibility/mobile QA and staged rollout; establish privacy-safe success/failure baselines.

## Architecture
Compose existing/new panels over the shared draft rather than adding another state layer. First-use and returning-owner paths differ; do not reset recovered drafts when onboarding appears. Publish and entitlement states come from shared controllers. Feature flags support the legacy editor through shared adapters until regression checks pass. Track counts/types/timing/outcomes rather than identity/content data.

## Studio/UI Polish
Apply the master plan's token/type/spacing system consistently, with plain task labels and field-level errors. Primary screen stays focused on the page. Test tablet/phone sheets, virtual keyboard, safe areas, zoom, motion preferences and screen readers. Clear distinction among local draft, public uploaded assets and confirmed publication. No sparkle buttons, nested accordions, technical jargon on the default path or transcript scroll jumps.

## Required Tests
Full create/import/edit/recover/assistant/apply/undo/publish flows; access to all existing utility; wallet/token/chain logos and payment QR regressions; owner/visitor trust boundaries; desktop 1440px/mobile 390px/tablet/320px overflow, console, focus and scroll tests. Measure first useful publish, reorder completion, recovery and publication failures without collecting content. npx tsc --noEmit, full automated suite, production build, localhost route/API checks and explicitly confirmed live wallet verification.

## Definition of Done
Representative owners complete core tasks without instruction; no tested flow confuses local saving with publication. Every previously supported utility remains reachable and functional. All phase regression suites, public discovery checks and accessibility/mobile gates pass. Rollout/rollback and remaining limitations are recorded; no unsupported success metrics are claimed.

## Implemented locally
Studio now has Page, Appearance, Assistant and Settings tabs. Page focuses on the editable canvas; profile/social details open separately. Personal page, Portfolio and Receive payments starting sets contain editable placeholders with no fabricated links or claims. Assistant setup starts with purpose, greeting, capabilities and starter questions; existing skills/integrations/discovery remain in Advanced settings. A separate preview offers phone/desktop widths and a clear return to editing.

Primary controls use 44px targets, mobile editors use a full-height sheet with safe-area padding, and the workspace toolbar wraps on narrow screens. Draft, uploaded public assets and wallet-confirmed publication are described separately. Feature rollback uses the legacy-editor environment flag over the shared draft. No representative-owner usability or success metrics have been claimed; actual owner sessions and a wallet-confirmed publication remain acceptance checks before release.

## Verification and release status
Local implementation passes 100 automated tests, `npx tsc --noEmit`, production build, production-server route/API checks and the applicable desktop/mobile browser fixtures. See [verification evidence](studio-implementation-verification.md). No pushes/deployments. Real owner-wallet acceptance and representative-owner usability remain pending; public model smoke is blocked by the existing 30/30 monthly quota. These are local verification results, not a claim that the release Definition of Done is complete.
