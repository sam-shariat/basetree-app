# Consumer Studio builder and agent editing plan

Kind: software — a consumer profile editor for Basename owners.
Design direction: BaseTree's existing Obsidian/Base Blue palette, Space Grotesk headings, DM Sans body, Space Mono for addresses and technical data. Signature interaction: the profile itself is the editing surface; manual and assistant changes appear in the same canvas and the same undo history.

Status: planning complete; task 07 implemented and verified locally, tasks 08–11 planned. Review date: 2026-12-13. Branch: `docs/studio-builder-plan`.

## Scope and recommendation

Make creating, arranging, and publishing a useful profile easy for someone who has never used a website builder. Keep the existing payment, NFT, social, document, and agent utilities available through contextual controls.

Build an ordered, responsive profile canvas first. Users can drag content into a position, select a block to edit, ask the assistant to change it, undo, and publish. Preserve the established one-column public profile structure initially. Arbitrary positioning, nested columns, and custom breakpoint editors are deferred until the simpler builder is proven useful.

Two agent experiences serve different people:
- **Owner assistant:** researches and proposes changes to the owner's current draft. Changes require Apply; publication requires the existing explicit wallet confirmation.
- **Visitor assistant:** answers questions using the published profile and selected public content, surfaces relevant blocks, and prepares existing payment/contact action cards. It cannot read unpublished drafts or edit profiles.

This is a code and architecture review with interaction/design planning. Wallet-connected Studio behavior, screenshots, touch ergonomics, accessibility, and production agent behavior were not exercised during this review. Findings below are code observations and risks, not a claim that each was reproduced in a browser. No product code or dependency changes are included in this planning task.

## Review findings

| Priority | Evidence | Finding and consequence | Planned response |
|---|---|---|---|
| P0 | `types/index.ts: CustomLink`; `components/manage/ManageLinks.tsx` | Blocks lack IDs. React keys include list indexes, edits/removals target indexes, and order also lives in `styles.order`. Reorder can remount editors and makes agent targeting fragile. | Stable IDs; one canonical ordered draft; operations target IDs. |
| P0 | `core/atoms/index.ts`; `ManageLinks.tsx`; `components/Profile/Links.tsx` | Both `linksAtom` and `linksArrayAtom` are written separately. Public rendering also writes the shared links atom. | Scoped owner draft state; public renderer consumes props; preview is read-only. |
| P0 | `components/manage/ManageLink.tsx`; `pages/name/[name].tsx` | Per-block Save commits local component state to the draft, then Save on-chain publishes it. The two saves have different meanings; uncommitted field edits can be omitted from preview/publication. | Controlled fields update the draft; one Publish action; no per-block Save. |
| P0 | `components/manage/ManageBlock.jsx`; `components/Profile/Block.jsx` | Rich-text JSON is parsed without a safe fallback. Editor serialization keeps type/content/props but drops `children` and IDs. Nested content can be lost. | Versioned rich-text adapter; preserve complete supported document trees and unknown fields; contain malformed blocks. |
| P0 | `pages/api/ai/studio-assist.ts`; `StudioAiCopilot.tsx` | Proposal IDs restart as `prop-1` each request while applied IDs span the conversation. Proposal schemas and application use loose payloads and have no draft revision guard. | Unique request/proposal IDs, shared schemas, revision-bound atomic operations, idempotent Apply and undo. |
| P0 | `pages/api/ai/studio-assist.ts` | Supplied name/draft owner are accepted and quota is consumed without an owner session check in this handler. A caller can request work under another name's quota; draft wallet data is not ownership proof. | Verify ownership before quota consumption and draft assistance; bounded input; distributed abuse controls. Test current ownership/resolver authorization rather than trusting client claims. |
| P1 | `AddLinkButton.tsx`; `ManageLink.tsx`; `ManageLinks.tsx` | Addition/editing duplicate type-specific conditionals and content upload logic. New blocks prepend; selected-position insertion is unavailable. | Shared block registry, common inspector, insertion anchors, shared asset pipeline. |
| P1 | `ManageLinks.tsx` | Drag-handle reordering already exists through `react-sortable-hoc`; the missing capability is a coherent visual builder. | Replace the ordering implementation as part of the canvas, preserving working functionality during rollout. |
| P1 | `pages/name/[name].tsx`; `ManageAiAgent.tsx` | Five peer tabs split profile, blocks, socials/wallets, styling, and agent configuration. Advanced tool switches, skills, webhooks and discovery details create a large settings surface. | Page / Appearance / Assistant / Settings; task-based defaults and secondary advanced views. |
| P1 | `pages/api/ai/studio-assist.ts`; `pages/api/ai/chat.ts`; `core/lib/ai/mcpServer.ts` | Owner proposals can add basic links but cannot reliably update/reorder/delete all block types. Public chat has short block excerpts; MCP profile output exposes link metadata rather than a structured content API. | Owner block operation proposals; separate published block retrieval with citation metadata and permission filtering. |
| P1 | `core/lib/ai/providers.ts` | AgentRunParams has no cancellation signal. Existing tools have some individual timeouts, but request lifecycle cancellation is not a shared runtime contract. | Abort propagation, request time budgets, progress/error protocol, safe failover and deduplication. |
| P1 | `pages/api/ai/studio-assist.ts`; `pages/api/ai/chat.ts` | Plan-limit copy says unlimited in places while code enforces finite quotas. | Derive quota labels and upgrade claims from billing entitlements; consistent remaining-use display. |
| P1 | `ManageUpload.tsx`; `pages/api/upload.ts`; `saveProfile` | Media upload, content overflow, and full-link overflow happen at different points; budget thresholds count JS characters. Relative gateway URLs are stored in media fields. | Recoverable upload states, canonical asset references, encoded-byte budget policy, shared publication preflight. |

`react-sortable-hoc` maintainers explicitly direct new work toward dnd kit. Use dnd kit as the preferred candidate, but validate and pin a React 18/Next 15 compatible version/API family in a small implementation spike. Do not mix examples from older `@dnd-kit/core`/`sortable` APIs with the newer React API. Sources: [maintainer notice](https://github.com/clauderic/react-sortable-hoc), [current React quickstart](https://dndkit.com/react/quickstart/).

## Consumer experience and navigation

Primary job: “Make my page represent me, then share it.” All detailed utilities support that job.

| Area | Default view | Secondary controls |
|---|---|---|
| Page | Name/photo/bio, socials, ordered content, Add content, live editing | Import, page outline, individual block settings |
| Appearance | Existing theme presets, font, button style, desktop/phone preview | Custom colors, backgrounds and detailed layout |
| Assistant | Purpose, greeting, starter questions, knowledge sources, Test assistant | Custom instructions, capabilities, paid skills, integrations, developer endpoints |
| Settings | Receiving wallets, publication status and account | Billing/usage, exports, technical details |

Wallet settings are reachable from a payment block through “Change receiving wallet.” Existing utility does not disappear. Developer endpoints remain discoverable under “Connect other agents,” rather than sitting next to basic greeting controls.

New-owner path: About you → Add useful content → Preview and publish. Offer optional “Help me draft this” at each step. Returning owners open their page/draft immediately; do not replay onboarding. Suggested starting sets: Personal page, Portfolio, Receive payments. Templates are editable block sets with real user-supplied content, never invented identity claims or URLs.

### Desktop layout

```text
basetree.app / sam.base.eth     Draft saved on this device    Preview   Publish
────────────────────────────────────────────────────────────────────────────
Page          │                                                │ Edit content
Appearance    │  Avatar · Name · Bio · Socials                  │ Selected: PDF
Assistant     │                                                │ Title
Settings      │  Portfolio link                           ⋮    │ Document / Replace
              │  ─────────── + Add here ──────────────         │ Appearance
              │  Selected PDF: “My work”                  ⋮    │ Use in answers
              │  Receive a payment                        ⋮    │
              │                                                │ Ask assistant
              │  + Add content                                 │ [Make this shorter]
              │                                                │
              │  Undo  Redo                  Desktop / Phone   │
```

The canvas uses the public block renderer with edit overlays. Selecting it opens the inspector. Real links/payments/embeds are inert while editing; Preview enters visitor mode. Avoid a permanent fourth column: Add content replaces the inspector, and asking the assistant replaces its contents with a contextual conversation. At medium widths use a panel/drawer; the canvas retains usable width.

### Mobile layout

One column: header with page identity and publication state, page canvas, persistent Add content and Publish actions with safe-area spacing. Selection opens a keyboard-aware full-height editing sheet with an explicit Done/Back action; edits already belong to the draft. The block menu offers Move up / Move down / Move to position, duplicate and delete. Touch drag starts only from a handle with an activation delay/tolerance; normal scrolling, text selection, and inputs must continue to work.

Provide keyboard sorting, position announcements, Escape to cancel, and simple pointer alternatives. W3C's guidance requires an alternative to dragging; keyboard support alone does not cover the simple-pointer requirement. [WCAG dragging guidance](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements).

### Block interactions

- One **Add content** action. Searchable picker: Link, Text, Image, PDF, Video, Receive payment; More content exposes headings, rich text, social embeds, NFTs, charts, and other currently supported utilities.
- Click a picker entry to insert at the selected anchor. Desktop users can also drag from the picker onto visible drop targets. Dragging is optional in every flow.
- Paste a URL to suggest an appropriate type; preserve URL path/query case and allow changing the suggestion. Do not auto-fetch until the shared URL safety rules pass.
- Select to edit in one flat inspector. Content first; Appearance and per-type optional settings are secondary controls, without nested accordions.
- Blocks have duplicate/delete/move controls. Delete is undoable; deleting a block never silently deletes its public IPFS file.
- Upload by file picker or file drop. Show truthful Uploading / Uploaded / Failed states; Retry or Replace preserves the surrounding draft. Do not simulate percentage progress if transport does not report it.
- Add visibility only after the renderer, agent reads and discovery adapters all support it. Label it “Hide from page.” Hiding is presentation, not privacy: published resolver/IPFS content remains public.
- Empty state: “Add your first link” and “Start with a template.” Errors sit beside the affected field, with a retry or correction action.

## Studio/UI polish direction

Tokens: canvas `#080B10`, panels `#10151E`, selected surface `#182231`, primary `#0052FF`, text `#F4F7FB`, muted text `#A7B2C3`; check contrast in implementation. Existing `--bt-*` tokens remain authoritative; add semantic tokens rather than scattering new literals.

Typography: Space Grotesk for page/editor headings, DM Sans for body and controls, Space Mono only for addresses/technical data. Proposed scale: page title 24/30, panel title 18/24, body 15/22, field labels 13/18. Test wrapping and zoom rather than fixing text heights.

Use a small 8px spacing rhythm, one border treatment, a restrained 12px panel radius, and 44px primary touch controls. Blue marks a selected block or a primary action; it is not used as a decorative wash on every card. Keep the actual profile content visually dominant.

Signature: an unmistakable selection outline with a small insertion rail linking an agent proposal to the exact affected block. A proposal can temporarily preview “Before / After,” then Apply updates the same canvas. Remove decorative scores, badge stacks, and repeated status labels from this primary editing loop. Motion only communicates selection, insertion, reorder, and completion; reduced-motion mode uses immediate states. No sparkle icons, hovering gimmicks, scroll-triggered content reveals, or chat-induced page jumps.

Skill application: frontend-design supplies the content-led direction, type/token system and layout critique; design-taste-frontend supplies coherent controls, equal edges, plain copy, real product surfaces, keyboard/mobile checks and restraint. This is an authenticated editor planning task, not a marketing-page build: hero/palette lotteries, stock photography, fullscreen marketing sections and effects are not applied over BaseTree's explicit brand and application constraints. No visual build/gate PASS is claimed.

## Shared architecture

### Block registry and compatibility

Introduce `core/lib/blocks/` containing the registry, schemas, legacy adapter, serializers and shared operations. Each registered type defines its consumer label, defaults, validator, editor, public renderer, assets, AI-editable fields, and safe text extraction.

Use an internal `BlockNode` with stable ID, version, type, content/props, appearance, and visibility/knowledge settings. Use `ProfileDraft` with schemaVersion, domain/chain/wallet scope, baseline published-record hash, revision, ordered blocks, profile fields and existing agent configuration. Large rich text stays an asset/document reference after serialization, with a parsed editor representation in memory.

Keep the existing `xyz.basetree.links` array wire format in the first release. Add optional IDs/metadata only after round-trip tests prove old readers tolerate them; preserve legacy type strings and existing order/styles fields at the boundary. Generate persistent IDs for legacy blocks once on draft import, including duplicate-looking blocks; never regenerate on render. Unknown block types/fields survive import/edit/export unchanged and appear as a preserved unsupported block rather than vanishing. Newer schema versions must not be silently downgraded.

Do not change resolver keys to match the new web domain. Do not bundle a generic grid engine or a new rich-text engine into this migration. Existing rich-text conversion must preserve nested children and handle invalid JSON safely before exposing it to agent editing.

### One draft and operation pipeline

UI fields, drag/drop and agent proposals all dispatch typed operations through one validator/reducer:
`insertBlock`, `updateBlock`, `moveBlock`, `duplicateBlock`, `removeBlock`, `setBlockVisibility`, plus scoped profile/theme/agent-config patches.

Use IDs and insertion anchors (`beforeId` / `afterId`), not array indexes. A batch either validates/applies entirely or leaves the draft unchanged. Derive `styles.order` only during legacy serialization. One operation batch is one undo step; typing is coalesced. Selection, panel state, chat text and in-flight upload progress are not serialized into the profile.

Persist local drafts by chain + domain + verified editing account; show “Saved on this device” separately from “Published.” Persist after successful operations with debouncing; recover after reload; do not overwrite a recovered draft with late profile reads. Version the stored draft, handle quota/storage failure visibly, and let the owner discard/export it. On account/domain switch isolate state and close stale proposals. Published changes in another tab/device trigger comparison against the baseline before overwrite.

### Publication

A single Publish action validates all blocks and receiving addresses, waits for necessary assets, shows an understandable change summary, prepares calldata and estimated cost, then requests the user's wallet confirmation. Keep `dataSuffix: BASE_BUILDER_DATA_SUFFIX` on every Base write. No drag, autosave, assistant Apply or background task signs a transaction.

Model states explicitly: draft → validating → uploading assets → wallet confirmation → transaction submitted → confirming → published; failures keep the draft and allow a safe retry. Only a confirmed receipt plus successful record reload updates the published baseline. Read/compare current record hashes before submission to surface stale-draft conflicts; this is not a claim of atomic chain compare-and-swap. Freeze the published revision while allowing later edits to remain a newer local draft.

Use one measured encoded-byte overflow policy for block documents and complete link records. Preserve existing readable IPFS references, canonicalize new uploads to `ipfs://` where schemas permit, and resolve gateway URLs at rendering time. Avoid repeated pinning on every keystroke. An uploaded file is publicly accessible before on-chain publication; make that clear beside uploads, especially PDFs.

## Owner assistant integration

First authenticate draft assistance with an owner-authorized session: nonce, expiry, domain and chain binding; verify authorization against current chain ownership/approved editor rules. Reuse existing wallet auth patterns where compatible, account for smart-wallet signatures, reject replay and ownership changes, and authenticate before consuming the named owner's quota. Extend compatible authorization and per-owner/IP upload limits to the asset endpoint before broader file-drop/agent use; update its clients together so legitimate uploads keep working. Never infer authorization from a receiving address or client-supplied `owner` field. Local editing/preview can remain available while a session is established; assistant access and publication have distinct checks.

Replace loose proposal payloads and delimited link strings with validated discriminated schemas from the shared registry. The current tool schema helper supports a restricted subset, so extend provider-specific schema adapters deliberately; do not assume arbitrary nested schemas work across all configured providers.

Proposal envelope: unique request/session/proposal IDs; schemaVersion; domain; baseRevision and baseline hash; summary; affected block IDs; typed operations; explicit warnings; source citations. Server validates model output, and client validates again against its current draft. A stale revision shows “Your page changed. Refresh this suggestion”; do not silently overwrite later edits. Apply is idempotent across rerenders/reconnects, and undo restores the whole proposal batch.

First commands: “Add my portfolio link after About,” “Move payment above my projects,” “Rewrite this block more clearly,” “Create a services section from these facts,” and “Show me a cleaner order.” Selected blocks enter context by ID; research results carry sources. Missing URLs/content produce a focused question or an un-applied placeholder in the proposal, never invented publishable content.

Separate trusted owner settings from user-authored or imported document text. All retrieved/imported content uses untrusted-data wrapping; use safe URL validation and network/redirect/DNS protections for actual fetches. Agent output is treated as a proposal, never executable HTML, arbitrary CSS, wallet calldata, or a tool authority upgrade.

## Public agent and runtime improvements

Published block knowledge: shared `list_profile_blocks` / `read_profile_block` tools with stable IDs, content type, title, public URL, source record/revision and grounded excerpts. Public chat, MCP and llms discovery use the same published visibility/knowledge policy. External MCP stays read-only; owner draft-edit tools are not added to the public MCP endpoint. Existing client action cards remain explicit wallet-confirmed actions.

Start with structured text, link summaries and rich text. PDF extraction is a separate opt-in capability after fetch limits, content verification, timeouts, parser isolation and prompt-injection tests exist. No automatic crawling of every uploaded document, OCR or vector database in the first builder release. Scanned/encrypted/unsupported PDFs return a clear unsupported status, not guessed content. Cache by immutable CID/content hash plus publication/policy revision; invalidate policy decisions when the profile changes. Never include unpublished local content, webhook secrets or private Deal Desk data in public caches.

Consumer Assistant setup: answer three questions—what visitors should learn, what content it may use, and which actions it may offer. Presets select real existing capabilities. Offer a separate “Test assistant” conversation against the current draft with a Draft preview label and owner authorization; public URLs continue serving published content. Advanced tools, priced skills, instructions and agent endpoints remain accessible.

Runtime quality: a shared requestId/event protocol; tool start/result/error; proposal; citations; usage; completion. Stop/cancel aborts provider/tool work; network disconnect handling is explicit. Bound context, tool steps, fetch sizes and request time. Provider failover cannot emit duplicate proposals/cards or repeat non-read side effects. Separate retryable timeouts from validation/auth/quota errors. Show a short answer first, expandable source/tool details, meaningful errors and an honest quota meter sourced from entitlements.

Add evaluation fixtures for block editing, vague requests, unsupported types, grounded citations, malicious imported content, stale proposals, quota/timeout/failover and exact payment requests. Trace only safe metadata (latency, tool outcome, token/usage counts); do not log secrets, raw private drafts or document bodies by default.

## Delivery sequence

| Task | Priority | Outcome | Depends on |
|---|---|---|---|
| [07 — Draft foundation](07-studio-draft-foundation.md) | P0 | Stable IDs, lossless adapters, shared draft/operations/history, owner-assistance authorization baseline | None |
| [08 — Visual builder](08-studio-visual-builder.md) | P1 | Select/edit canvas, searchable insertion, accessible drag/drop, reliable uploads/publish | 07 |
| [09 — Agent editing](09-studio-agent-block-editing.md) | P1 | Typed, revision-aware proposals for all supported editable blocks, contextual Apply/undo | 07, 08 |
| [10 — Public knowledge and runtime](10-agent-block-knowledge-runtime.md) | P1 | Published block retrieval, citations, capability presets, cancellation/failover/evaluation | 07; integrate after 09 |
| [11 — Consumer flow and release QA](11-consumer-studio-polish.md) | P1 | Finished navigation/onboarding/mobile flows, accessible copy, instrumented staged release | 08–10 |

Each implementation task gets its own feature branch/PR, HANDOFF updates, automated tests, type-check, live API checks and desktop/mobile QA. Ship the draft foundation behind the existing editor, then introduce the canvas behind a feature flag. Keep the old editor as a rollback until legacy round trips, transaction boundaries and regression checks pass. Route both editors through the same adapters; do not maintain two independent write implementations. Never roll back by deleting or rewriting users' chain records. Migration fixtures include duplicate links, all current types, nested documents, IPFS overflow, malformed/unknown types and old profiles.

The visual interaction prototype is the first design deliverable of task 08, before wiring all type editors. Validate add/edit/reorder/publish and mobile movement with representative owners before extending layout complexity.

## Required tests and release acceptance

- Domain/model tests: stable IDs through duplicate/reorder/reload, byte-preserving unknown fields, legacy order, rich-text children, malformed JSON, encoded-byte thresholds, full import/export/serialize round trips.
- Draft/history tests: atomic batches, undo/redo, correct selected block after move, account/domain isolation, storage failure, stale external updates and in-flight publication revision snapshots.
- Handler/agent tests: owner auth/replay/expiry/smart-wallet/transfer, validation before quota, unique IDs, malformed model/tool output, stale/duplicate proposals, bounded context, cancelled streams, failover deduplication, consistent quota messaging, public MCP edit rejection and published-only visibility filtering.
- Builder integration/E2E: insert at position, type continuously then reorder without losing text/focus, duplicate, delete+undo, search picker, paste detection, keyboard/pointer/touch reorder, file drop/retry, preview without navigation/payment activation, and applying an assistant edit while another block has changed.
- Publish E2E: asset failure, rejected wallet prompt, insufficient funds, reverted transaction, replacement/retry, successful receipt/reload, and later draft edits surviving an earlier publication. Mock providers/wallets in automated tests; real Base writes only with the owner's explicit confirmation.
- `npx tsc --noEmit`, full automated suite, production build; localhost affected routes return HTTP 200; curl verifies draft API validation/auth and public discovery schemas. Test payment decimals checks, builder suffix and current resolver reads remain intact.
- Visual/mobile: 1440px, intermediate tablet widths and 390px; extra 320px overflow check; zero horizontal overflow, console errors or chat scroll jumps. Keyboard-only, screen-reader announcements, reduced motion, visible focus, touch targets, zoom, virtual keyboard and safe-area controls.
- Targets for usability testing (not measured claims): a new owner can add/reorder a link without instruction; returning owners can locate payment settings; no tester confuses locally saved with published; an owner can understand and undo an agent suggestion before publication. Baseline task time and failure rate before claiming improvement.
- Privacy-safe product events: picker opened, block inserted, reorder completed, draft recovered, upload failed, proposal applied/undone, publish started/completed/failed. Capture counts/type/timing/outcome, not wallet addresses, block text, URLs or chat/document content.

## Definition of Done

Planning is complete when the review evidence, interaction direction, architecture boundaries, phase specs and test gates are documented and linked from BOARD/HANDOFF. Implementation completion requires every phase's own Definition of Done; none are marked implemented by this plan. Final success means users can build manually or with the assistant, recover/undo work, and explicitly publish the same predictable profile without losing existing utility or legacy content.

## Planning verification

This change contains documentation only. All relative plan/spec links resolve and `git diff --check` passes. Existing application baseline: 36/36 tests pass, `npx tsc --noEmit` exits 0, and local Studio `/name/basetree.base.eth` returns HTTP 200. These checks do not validate the proposed UI or new agent behavior; implementation tests and visual/mobile checks remain required in tasks 07–11. No implementation, deployment or chain transaction was performed for this plan.

## Implementation checkpoint — 2026-12-13
Tasks 07–12 are implemented and locally verified; [task 12](12-ui-theme-alignment.md) adds the requested legacy theme alignment. The canvas retains an environment rollback to the shared-draft legacy list. See [verification evidence and release acceptance](studio-implementation-verification.md) for all test/UI/API gates, mock-versus-real boundaries, the existing chat quota blocker and pending owner-wallet/usability checks. No new remote changes are authorized until acceptance is complete. The planning-only verification above records the original planning baseline; it does not describe the current implementation.
