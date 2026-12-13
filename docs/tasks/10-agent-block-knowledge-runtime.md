# 10 — Published block knowledge and agent reliability

Status: P1; planned; depends on 07; integrate after 09. Implementation not started.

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
