# 11 — Consumer Studio flow, onboarding and release QA

Status: P1; planned; depends on 08–10. Implementation not started.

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
