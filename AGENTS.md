# AGENTS.md — BaseTree

> BaseTree is an on-chain AI profile & identity studio for Base domains (`.base.eth` Basenames). Every profile is stored directly on the Base L2 PublicResolver (`xyz.basetree.*` text records with IPFS overflow), powered by an AI Agent with live on-chain tools, web search, and any-token multichain checkout.

This file is the **engineering entry point** for agents working in this repository. Keep `CLAUDE.md` synchronized with `AGENTS.md`.

---

## 1. Handoff Checklist Discipline (Required on Every Multi-Step Task)

Start every session by reading `docs/HANDOFF.md` and `docs/tasks/BOARD.md`.

1. **Before coding:** Add every deliverable to `docs/HANDOFF.md` as an unchecked checklist item (`- [ ] ...`).
2. **During work:** Update `docs/HANDOFF.md` after each completed deliverable and before ending any turn (especially before hitting context/usage limits or switching agents).
3. **Never mark partial work complete:** Mark `[x]` **only** after the code, automated tests, type-check (`npx tsc --noEmit`), and live route/API verification all pass. Record any blockers, caveats, or concrete next step beside unfinished items.
4. **Per-task documentation:** Every feature task lives in `docs/tasks/<task-slug>.md` (or folder) with Scope, Architecture, Studio/UI Polish notes, Required Tests, and Definition of Done. Update the task file and `docs/tasks/BOARD.md` when status changes.

---

## 2. Testing & Verification Standards

Every feature, bug fix, or API change **must** ship with automated tests and end-to-end verification before being marked done:

1. **Type-check:** `npx tsc --noEmit` must exit `0` with zero new errors.
2. **Unit & API tests:** Write focused automated tests for every new parser, pricing/x402 helper, MCP/A2A serializer, token resolver, wallet validator, and API handler (using Node's built-in `node --test` or Vitest once added). Test both happy paths and fail-closed / error paths.
3. **Live route & endpoint verification:** Verify affected pages return `HTTP 200` on `http://localhost:3000` and curl-verify new API endpoints (SSE streams, JSON schemas, HTTP 402 responses, MCP JSON-RPC calls).
4. **Visual / Mobile QA:** Verify layout at both desktop (`1440px`) and mobile (`390px`) with zero horizontal overflow, zero console errors, and zero unwanted page scroll jumps.

---

## 3. Architecture & Trust Boundaries (Never Crossed)

| Boundary | Enforcement |
|---|---|
| **Never take custody of user private keys.** | All on-chain writes (Basename resolver updates, payments, swaps, x402 settlements, Basename registrations) require explicit user wallet confirmation via OnchainKit / wagmi. Chat intent or Studio AI Copilot proposals (`compose_no_write`) may **only** stage drafts or render client action cards — never auto-sign. |
| **Always attach ERC-8021 Base Builder Code (`bc_5fe0nhow`).** | Every Base write (`writeContractAsync`, `sendTransactionAsync`, `useWriteContracts`) must pass `dataSuffix: BASE_BUILDER_DATA_SUFFIX` from `core/lib/builderCode.ts`. |
| **Always verify ERC-20 `decimals()` on-chain before transfer encoding.** | Never blindly trust third-party token search decimals when encoding `transfer` amounts (`PaymentModalContent.tsx`). Always read `decimals()` via `viem` / `wagmi` and display the truncated contract address. |
| **Untrusted external data boundary.** | All external web search results, fetched profile links, X/Farcaster posts, GitHub events, NFT metadata, and custom webhook responses **must** be wrapped in `<untrusted_data source="...">...</untrusted_data>` (`core/lib/ai/tools/untrusted.ts`) and SSRF-checked via `validateSafePublicUrl`. |
| **No secrets in git, logs, or responses.** | `.env` is strictly gitignored (`*.env`). Never log or echo API keys (`GEMINI_API_KEY`, `BASESCAN_API_KEY`, `PINATA_JWT`, etc.). |
| **No expired domain URLs.** | Never hardcode `basetree.xyz`. Always derive canonical URLs from `SITE_URL` / `SITE_URL_SHORT` (`NEXT_PUBLIC_SITE_URL`, defaulting to `https://basetree.online`). |
| **Direct Base L2Resolver reads.** | Use `getBasenameText` and `getBasenameAddress` in `core/lib/ens.ts` instead of `viem`'s `getEnsText` / `getEnsAddress` (which revert via `resolveWithGateways` on Base L2Resolver). |
| **Never bypass git hooks or force-push `main`.** | Use scoped feature branches and clean PRs. Never use `--no-verify` unless explicitly requested by the user. |

---

## 4. Design System Guardrails

- **Theme:** Obsidian `#080B10` / `#10151E` + Base Blue `#0052FF` (`--bt-*` CSS tokens in `styles/globals.css`).
- **Typography:** `Space Grotesk` (headings), `DM Sans` / `Inter` (body), `Space Mono` (addresses, chain labels, eyebrows).
- **Anti-Slop Rules:**
  - **No sparkle/star icons** (`RiSparkling*`, `Sparkles`, etc.) on AI buttons or headers.
  - **No nested accordions** in Studio tabs; keep controls flat, scannable, and `36px–44px` tall.
  - **No `scrollIntoView()`** inside embedded chat widgets (always scroll only the inner transcript container `el.scrollTop = el.scrollHeight`).
  - **Always use `<TokenLogo />` and `<ChainLogo />`** (`components/TokenLogo.tsx`, ported from Setova) anywhere tokens or chains appear, and `<BaseTreeQrCode />` for payment QR codes.

---

## 5. Git & PR Workflow

- Work on a dedicated feature branch per logical unit (`feat/<slug>`, `fix/<slug>`, `docs/<slug>`).
- Keep PRs focused, reviewable, and documented (summary, files changed, verification steps).
- Update `docs/HANDOFF.md` and `docs/tasks/BOARD.md` in the same PR when completing a task.
