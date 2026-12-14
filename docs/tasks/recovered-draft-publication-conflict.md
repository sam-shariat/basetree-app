# Recovered draft publication conflict

Status: verified_local; local only, no pushes.

## Scope
Fix false “page changed since you opened it” errors after recovering and publishing a draft, without weakening genuine concurrent-change checks.

## Architecture
Capture every managed text record, including the social-record index, from the exact publication resolver. Keep effective legacy fallback display values separate from the raw write-target baseline. Strict RPC reads must propagate failures; recovery changes draft state only. Detect a changed resolver before requesting a wallet write.

## Studio/UI polish
Preserve the recovered draft and existing single Publish flow. Real external edits still require reload/comparison. Read failures must not masquerade as changed or empty records.

## Required tests
Recover → edit socials → publish preflight with an unchanged nonempty index; active/legacy fallback differences; genuine external index/field edits; RPC failures; resolver changes. Full suite, type-check, build and localhost route/API checks. Real transaction confirmation stays with the owner.

## Definition of Done
An unchanged published page passes preflight after draft recovery; actual resolver/text changes fail closed. Regression evidence and remaining real-wallet limits are recorded. No push or live transaction.

## Root cause and implementation
The social-record index was fetched separately but omitted from `publishedTexts`. In addition, the editor loaded effective values with legacy fallback while preflight queried the explicit active resolver. A recovered draft could therefore compare inherited, nonempty values against empty active records and falsely fail. Read-only checks reproduced the old failure on both tested live profiles.

`loadPublishedTextSnapshot` now includes the index and keeps raw target, fallback-source and displayed values separate. Additional known social keys are tracked for recovery without re-adding unlisted contacts to the displayed profile. Publish refreshes the resolver, verifies both relevant source baselines, and verifies receipts against the exact write resolver. Strict reads fail safely on RPC errors rather than treating failures as empty records or exposing endpoint details.

## Verification
- 105/105 automated tests; `npx tsc --noEmit` and production build pass.
- Five regression tests cover recovery/index changes, legacy/active values, genuine external changes, strict RPC failures, resolver changes and unlisted-contact preservation.
- `node --experimental-strip-types tests/studio-publication-live.mjs`: old false conflicts reproduced and corrected preflight passes on `basetree.base.eth` and `0xsamy.base.eth`, with zero writes.
- Browser recovery followed by publication preflight passes at 1440px/390px with zero console errors/overflow. Screenshots: `/tmp/basetree-recovery-1440.png`, `/tmp/basetree-recovery-390.png`.
- Nine production-server route/API check groups pass. QA routes cleaned and excluded from production; sitemap timestamp churn restored.

Corrected production preview is running at localhost:3000. User should reload once, recover the saved draft and retry Publish. No wallet signature/transaction was produced by this verification, and nothing was pushed or deployed.
