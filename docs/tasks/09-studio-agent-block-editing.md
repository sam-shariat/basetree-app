# 09 — Owner assistant block editing

Status: P1; planned; depends on 07 and 08. Implementation not started.

Master plan: [Consumer Studio builder and agent editing](studio-builder-and-agent-plan.md).

## Scope
- Extend owner assistance from basic field/link additions to validated insert/update/move/duplicate/remove operations for registered editable block types.
- Add selection context, unique proposal IDs, revision preconditions, visual diffs, idempotent Apply and atomic undo.
- Migrate existing profile/social/agent-setup proposal types to the same validated operation pipeline.
- Add draft-aware test conversations and source-linked research without exposing owner drafts to public chat.

## Architecture
Use shared proposal schemas and operations rather than importing UI types from a Next API handler. Envelope includes request/proposal IDs, domain/schema version, baseRevision, baseline hash, affected IDs, summary/operations/citations. Extend restricted provider schema adapters deliberately and validate outputs server-side and client-side. Only authenticated owner sessions use these tools (`compose_no_write`). Recheck revision on Apply; reject stale targets and refuse authority escalation or arbitrary HTML/CSS/calldata.

## Studio/UI Polish
Ask assistant from the selected block or the page. Show Before/After on the affected canvas blocks with Apply suggestion / Dismiss and ordinary Undo. One conversation lives in the contextual panel/sheet; no fourth desktop column. Stale suggestion has Refresh suggestion. All copy distinguishes applied-to-draft from published.

## Required Tests
Repeat prop-1 across separate requests regression, duplicate delivery/reconnect, malformed provider arguments, stale/delete/reorder/manual edits during generation, mismatched owner/domain, atomic rollback, partial-failure rejection, injection through draft/research, schema consistency across providers and no wallet/network write from Apply. Live authenticated SSE validation and 1440/390px QA.

## Definition of Done
Owner requests can target supported blocks by stable ID; repeated suggestions do not falsely appear applied or run twice. Applying one suggestion is one reversible draft action. Stale edits cannot overwrite newer work. Publication remains a separate explicit wallet-confirmed action. Public MCP/chat cannot invoke draft operations.
