# Task 05 — Verified Agent-to-Agent Intros & Inbound "Hire / Collaborate" Deal Desk

**Status:** `planned`  
**Priority:** P2 (Real-World Builder Utility + On-Chain Reputation)  
**Target Branch:** `feat/verified-agent-deal-desk`

---

## 1. Goal & Base Grant Value
Turn every Basename AI Agent into an **on-chain verified inbound deal desk** for builders, founders, and creators:
- Owners enable **Inbound Intros / Deal Desk** in Studio (configuring what inquiries they accept — e.g. Advisory, Audits, Speaking, Partnerships — 2–3 qualifying questions, minimum budget, optional spam-filter USDC deposit via `x402`, and a delivery webhook URL such as Telegram Bot / Discord Webhook / Slack / custom HTTPS endpoint).
- When a visitor (or another AI agent) tells `{name}`'s AI agent *"I want to hire {name} for a smart contract audit, budget $3k USDC"*:
  1. The agent collects structured details (scope, timeline, budget, contact handle).
  2. Automatically verifies the sender's **Basename + on-chain wallet age / Base footprint** (when wallet is connected or address/Basename is shared).
  3. Optionally gates submission behind a small Base USDC intro deposit (leveraging Task 02's `x402` verifier!).
  4. Renders an inline **Deal Brief Preview Card** for the visitor to confirm, then dispatches the verified brief to the owner's configured notification channel!

## 2. Related Section Polish (Studio Deal Desk & Inbox Config)
- **Studio `AI Agent` Tab (`ManageAiAgent.tsx`):**
  - Add a clean **"Inbound Deal Desk"** configuration section (enable toggle, inquiry categories pills, qualifying prompt, optional x402 intro fee, delivery destination with **Send Test Notification** button).
  - Ensure webhook URLs are SSRF-validated and optionally encrypted/masked or stored cleanly without exposing sensitive tokens publicly on-chain (use a server-side signed webhook registration or owner-verified delivery route so bot tokens NEVER get written in plaintext to `xyz.basetree.ai`!).

## 3. Technical Scope & Files
- **Deal Desk Config & Schema:** `core/lib/ai/dealDesk.ts` (public non-sensitive config stored in `xyz.basetree.ai`: `{ enabled, categories, minBudgetUsd, introFeeUsdc, qualifyingQuestions }`).
- **Private Delivery Destination Storage:** Never store Telegram/Discord webhook secrets in plaintext ENS records! Store owner-signed delivery targets securely server-side (verified via EIP-191 wallet signature proving Basename ownership via `getBasenameOwnership`) or route through a safe email/inbox API (`pages/api/ai/deal-desk/submit.ts` + `pages/api/ai/deal-desk/destination.ts`).
- **AI Tool & Card:**
  - `prepare_intro_request` (`compose_no_write` / `client_action`) in `core/lib/ai/tools/builtin.ts` & `registry.ts`.
  - Inline `deal_brief` confirmation card in `components/Profile/ChatBlockCards.tsx` showing verified sender Basename/age badge, structured brief, and Confirm & Send button.

## 4. Security & Trust Boundaries
- **No secret leakage on-chain:** Webhook URLs containing Discord/Slack/Telegram secrets must **never** be written to public ENS text records. Only non-sensitive public Deal Desk preferences live in `xyz.basetree.ai`.
- **Signature-verified ownership:** Updating an owner's private delivery webhook requires a fresh EIP-191 signature from the verified Basename owner (`getBasenameOwnership`).
- **Spam & abuse protection:** Strict per-IP rate limiting + optional `x402` Base USDC verification + `<untrusted_data>` / Markdown sanitization on outgoing notifications.

## 5. Required Automated Tests
- `core/lib/ai/__tests__/dealDesk.test.ts`:
  - Validates brief schema sanitization (strips HTML/injection payloads, enforces length caps).
  - Validates EIP-191 signature + Basename owner verification rejects non-owners.
  - Validates webhook secret never appears in serialized `xyz.basetree.ai` public config.
  - Validates rate limiting and optional `x402` fee enforcement.

## 6. Definition of Done
- [ ] Public Deal Desk config + private owner-signed delivery destination endpoint implemented safely.
- [ ] `prepare_intro_request` tool + inline `deal_brief` confirmation card verified end-to-end.
- [ ] Studio Deal Desk UI polished with test-delivery check.
- [ ] Automated tests pass + `npx tsc --noEmit` exits `0` + live verification passes.
- [ ] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
