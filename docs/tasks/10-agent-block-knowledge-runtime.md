# 10 — Published block knowledge and agent reliability

Status: P1; verified_local; release acceptance pending; depends on 07; integrate after 09. Implementation is locally verified; no pushes until release acceptance is complete.

Master plan: [Consumer Studio builder and agent editing](studio-builder-and-agent-plan.md).

## Scope
- Add shared published-only block listing/reading and grounded excerpts/citations to public chat, read-only MCP and discovery adapters.
- Start with structured text/link/rich-text sources; gate opt-in PDF parsing behind bounded, isolated extraction and explicit owner selection.
- Add shared cancellation/event/error/usage contracts, time/context/tool budgets and failover deduplication.
- Simplify assistant capability presets and draft testing; align all usage/upgrade copy with actual entitlements.

## Architecture
Registry supplies safe extraction and visibility/knowledge filtering. Cache immutable content by CID/hash plus current published policy/revision; never cache private drafts or destinations. Proposed read tools: `list_profile_blocks`, `read_profile_block`. Authenticated draft preview uses a distinct context/source and cannot be selected by public request parameters. Public MCP remains read-only. Shared runtime propagates AbortSignal into providers/tools; failures cannot duplicate already emitted cards/proposals or repeat non-read effects. Bounded fetches use URL/redirect/network protections and untrusted-data wrappers.

## Studio/UI Polish
Assistant setup asks what visitors should learn, which public sources to use and which actions to offer. Advanced instructions, paid skills, integrations and endpoints remain in secondary views. Answers cite the exact source/block; tools and technical traces expand on demand. Stop works; quota and unsupported-document messages are honest.

## Required Tests
Published-vs-draft isolation, hidden/excluded/unknown blocks, policy/cache changes, malformed/oversized/encrypted/scanned PDFs, injection, SSRF/redirect/DNS, source citations, public MCP edit rejection, cancellation/disconnect, tool timeout, failover duplicate suppression, exact-token payment regressions and quota-copy consistency. Build an agent evaluation fixture set before prompt changes; tsc/full suite/live JSON-RPC/SSE/route checks and mobile QA.

## Definition of Done
Visitors can find relevant published content with evidence, never unpublished drafts. Cancellation halts provider/tool work. Failover and retries do not repeat actions/proposals. Assistant limits match billing. Every new retrieval tool has bounded input/output and fail-closed behavior. PDF capability ships only after its isolation/security/error acceptance checks pass; otherwise stays visibly unavailable.

## Implemented locally
`core/lib/blocks/knowledge.ts` supplies stable legacy IDs, visibility and assistant-use policy, bounded rich-text excerpts and exact block citations. `core/lib/ai/blockKnowledge.ts` retrieves bounded immutable IPFS content and rechecks the supplied current published policy before cache access. Chat/MCP/llms requests refresh resolver policy; public callers cannot select an owner draft. MCP remains read-only. PDF extraction is deliberately unavailable and visibly link-only, including binary reads through the profile-link reader.

`runtime.ts` propagates cancellation through providers, native fetch, Impit and tools. Provider fallback caches read results across attempts and stops after tokens/citations/cards or non-read proposals commit. Tool execution is allowlisted per request. Public errors omit upstream credentials/details. External link/webhook reads validate and pin public DNS answers, revalidate redirects, and enforce time/byte budgets. Usage labels reflect finite server entitlements. Automated retrieval evaluations cover source/citation isolation, excluded/hidden/unknown blocks, policy changes, oversized documents and injected delimiter text; provider tests exercise actual fallback loops with mocked transports.

## Verification and release status
Local implementation passes 100 automated tests, `npx tsc --noEmit`, production build, production-server route/API checks and the applicable desktop/mobile browser fixtures. See [verification evidence](studio-implementation-verification.md). No pushes/deployments. Real owner-wallet acceptance and representative-owner usability remain pending; public model smoke is blocked by the existing 30/30 monthly quota. These are local verification results, not a claim that the release Definition of Done is complete.
