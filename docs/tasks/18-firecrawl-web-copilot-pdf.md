# 18 — Phase 2: Firecrawl Web Search, Link Reader, Studio URL Import & Opt-In PDF Knowledge

Status: verified_local. Local changes only.

## Scope
Put configured `FIRECRAWL_API_KEY` credits to high-leverage use with strict Redis caching and SSRF/untrusted-data boundaries:
1. Tier 2 cached Firecrawl `/v2/search` fallback in `runWebSearch`.
2. Tier 2 cached Firecrawl `/v2/scrape` Markdown fallback in `runReadProfileLink` for SPA / JS-rendered pages.
3. Studio Copilot "Import & Draft from URL" workflow proposing typed profile/link/block drafts.
4. Opt-in PDF text extraction (`extractPdfForAgent`) for published IPFS PDF blocks, cached permanently by CID in Upstash Redis.

## Architecture
- `core/lib/ai/firecrawl.ts`: bounded server-only Firecrawl `/v2/search` (15m Redis cache) and `/v2/scrape` (24h Redis cache) helpers with SSRF validation (`validateSafePublicUrl`), abort signal propagation, and byte/timeout caps.
- `core/lib/ai/pdfKnowledge.ts`: opt-in PDF extraction helper (isolated `safePublicFetch` + compact pure PDF text stream extractor / Firecrawl PDF scrape fallback), cached permanently in Redis under `bt:pdf:text:<cid>`, max 3 MB & 8,000 chars excerpt.
- `core/lib/blocks/model.ts` & `core/lib/blocks/knowledge.ts`: support optional `extractPdfForAgent?: boolean` on `pdf document` blocks (default `false`), continuing fail-closed `document_link_only_pdf_extraction_unavailable` unless explicitly opted in.

## Studio / UI Polish
- In `components/manage/BlockBuilder.tsx`: expose an explicit *"Extract PDF text for assistant"* switch (disabled when hidden or `agentKnowledge === false`) with clear public-IPFS notice.
- In `components/manage/StudioAiCopilot.tsx`: add quick URL import bar (*"Draft from URL"*) feeding into revision-bound proposals with real Before/After diff.

## Required Tests
- `core/lib/ai/__tests__/firecrawl.test.ts`
- `core/lib/ai/__tests__/pdfKnowledge.test.ts`
- Updated `core/lib/ai/__tests__/blockKnowledge.test.ts` proving default opt-out and opt-in bounded extraction.

## Definition of Done
Tests, `npx tsc --noEmit`, `yarn build`, and live search/scrape/proposal verification pass.
