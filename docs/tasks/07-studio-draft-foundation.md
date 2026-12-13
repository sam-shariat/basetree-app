# 07 — Studio draft foundation

Status: P0; verified_local. Ready for review on `feat/studio-draft-foundation`; not deployed. Real owner-wallet/model and on-chain publication smoke tests remain pending explicit owner wallet confirmation.

Master plan: [Consumer Studio builder and agent editing](studio-builder-and-agent-plan.md).

## Scope
- Add stable block IDs, a shared registry and lossless legacy adapters. Preserve all existing block types/unknown fields and full nested rich-text documents.
- Replace competing links atoms and index-targeted edits with a domain/account-scoped draft store and ID-targeted atomic operations. Isolate public rendering from owner state.
- Add undo/redo, local recovery, baseline/revision tracking, draft export and publication snapshot state.
- Establish authenticated owner sessions for draft assistance before named-owner quota consumption. Design upload authorization/rate/size controls using the same session, with compatible client integration before enforcement.

## Architecture
Proposed core modules: `core/lib/blocks/{registry,schema,legacy,operations,serialize}.ts`, `core/lib/studio/{draft,history,persistence,auth}.ts`. Keep wire data under existing `xyz.basetree.*` keys. Persist legacy IDs once per imported draft; use versioned migrations; reject unsafe downgrade. Share ownership verification with existing wallet authorization patterns and support smart-wallet verification. Client claims never establish ownership. Introduce adapters behind the current editor before replacing its UI.

## Studio/UI Polish
Clarify Saved on this device vs Published. No per-block Save once fields use controlled draft updates. Add recover/discard/export actions and inline validation; preserve current visual layout until the new canvas is ready.

## Required Tests
Lossless fixtures for every type, duplicate/unknown/malformed blocks, rich-text children, stable IDs and byte budgets; reducer/history/recovery/isolation/conflict tests; owner auth/nonce/expiry/replay/ownership-transfer/smart-wallet tests; quota-before-auth rejection; asset abuse limit tests. Full suite, tsc, build and local Studio/API validation.

## Definition of Done
Existing profiles render and serialize without loss, reorder cannot change block identity, undo/reload restores the same draft, public rendering cannot mutate it, and unauthorized callers cannot spend an owner's assistance quota. Legacy editor remains functional through the adapters. All required checks and desktop/mobile QA pass.

## Implementation notes

- `core/lib/blocks/model.ts` provides the initial registry, stable import IDs, separate legacy-order hydration, lossless serialization, atomic ID operations, safe full-tree rich-text parsing, link validation and encoded-byte sizing.
- Both old links atom names now refer to one canonical list. Existing block fields are controlled and update that list without a second Save. Public block rendering uses props, copies before sorting, and no longer writes owner block state or delays content with scroll reveals.
- `StudioDraftControls` adds full-profile undo/redo with same-field typing coalescing, scoped/versioned local recovery, explicit recovery choice, conflict messaging and JSON export. Corrupt/incompatible saved drafts are not silently overwritten.
- Publication captures a fixed profile snapshot; subsequent edits survive confirmation. Text-record preflight rejects a changed on-chain baseline; confirmed text records are re-read before updating the published baseline. This is optimistic conflict detection, not an atomic chain compare-and-swap. Coin/address concurrency is unchanged.
- Owner assistance uses an expiring signature **per request**, bound to the exact draft/messages, Base chain, name, wallet and random nonce. This is the first authorization implementation rather than a reusable login session. Each request verifies current management permission; the Base public client's verifier supports contract wallets. Redis atomically consumes nonces in production and fails closed on outages/missing configuration. Development-only memory fallback is bounded. Client signing occurs only after sending a request.
- Proposal IDs are unique across requests; draft context is wrapped as untrusted data. Upload authentication enforcement is deliberately not changed until the common asset/session client integration in task 08/09; existing file-size limits remain in place. A future short-lived owner session may reduce repeated signing prompts without weakening request binding or replay checks.

## Verification

- 57 automated tests pass, including new block round-trip/operation/rich-text validation, history/persistence, signature/replay/expiry/current-ownership, Redis failure and publication-conflict tests.
- `npx tsc --noEmit` and production build pass.
- Browser fixture at 1440px and 390px passes recovery, real controlled input edits, absence of per-block Save, undo/redo, operation-based reorder preserving identity/content, local persistence, export and zero horizontal overflow; zero uncaught page errors reported. Screenshot artifacts: `/tmp/basetree-studio-qa-1440.png`, `/tmp/basetree-studio-qa-390.png`. Reproduce with `tests/studio-qa.mjs` and `tests/fixtures/README.md`. Temporary routes are removed before build.
- Live unsigned and correctly signed **non-owner** assistance requests return HTTP 403 before inference/quota consumption. Live Redis rejects a concurrent nonce replay using an expiring test key.
- Remaining verification limits: no actual owner-wallet signing/model turn, smart-wallet live chain check, pointer/touch drag gesture, or on-chain publication was executed; signature variants/publication conflicts are covered with automated dependency tests. The visual canvas and gesture-specific QA belong to task 08. No private keys were requested or used outside a deterministic public test account; no deployment performed.

Production-build route verification also passes: Studio `/name/basetree.base.eth` and public `/jesse.base.eth` return HTTP 200; unsigned `/api/ai/studio-assist` returns HTTP 403.

Review checkpoint: [draft PR #20](https://github.com/sam-shariat/basetree-app/pull/20), not merged or deployed. Follow-up review hardened late load/publication callbacks so a switched account/domain cannot receive another scope's results or errors.
