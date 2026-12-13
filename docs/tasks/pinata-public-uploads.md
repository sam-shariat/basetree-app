# Pinata public uploads

## Scope
Fix confusing PDF upload authentication errors and align file/JSON uploads with https://docs.pinata.cloud/quickstart.

## Architecture
Use server-only `PINATA_JWT` (the JWT issued alongside the API key and API secret). POST multipart `file`, `network=public`, and `name` to `https://uploads.pinata.cloud/v3/files`; map `data.cid` to the existing `uri`, `cid`, and local gateway response. Preserve the 5 MB file limit. Do not expose upstream error bodies or thrown errors, which may contain secrets.

## Studio/UI Polish
Preserve the existing PDF block and shared upload hook. Return actionable messages for missing JWT, API-key-instead-of-JWT, revoked JWT, missing upload permissions, and provider limits. No layout changes.

## Required Tests
Handler tests for PDF bytes/MIME/name, JSON serialization, public network selection, CID response, missing/malformed credentials, method/input/size rejection, and provider/network/malformed-response failures. Full suite, `npx tsc --noEmit`, and local API/Studio route verification.

## Definition of Done
All tests/type-check pass and live PDF upload succeeds with valid credentials. Until the user configures `PINATA_JWT`, real provider verification remains blocked. Never mark the task done based only on mocked provider responses.

## Status
Implemented and verified locally; committed as `70680b3` and released through [PR #19](https://github.com/sam-shariat/basetree-app/pull/19). Production upload verification remains pending. User configured server-only `PINATA_JWT`; no secret values were printed or changed by the agent.

Validation: `npm test` passes 35/35 (6 new handler tests), `npx tsc --noEmit` exits 0, `git diff --check` passes. After restarting localhost:3000, real POST `/api/upload` PDF and JSON uploads both return HTTP 200. PDF retrieval via the local gateway returns HTTP 200, MIME `application/pdf`, and matches all 599 original bytes. Studio `/name/basetree.base.eth` returns HTTP 200. No UI/layout changes; browser/mobile QA and a wallet-connected Studio upload were not performed.

Public test artifacts contain only generated test data:
- PDF: `ipfs://bafkreierfhrvsk6xit3tctbb3tkavqcsilsomvffh4auow7kxq2bc3qvwu`
- JSON: `ipfs://bafkreigop4azun3fmjndq2ury6esslkxx6kb5hhyw55mwyjxwlh5p7jckm`

Production requires the same server-only `PINATA_JWT` in deployment settings and redeployment.
