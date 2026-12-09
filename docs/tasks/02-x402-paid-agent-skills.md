# Task 02 — `x402` Paid Agent Skills & Base USDC Micropayment Gating + Skill Pricing Polish

**Status:** `planned`  
**Priority:** P0 (Base Grant Flagship Standard — `x402` + Base Tx Volume)  
**Target Branch:** `feat/x402-paid-skills`

---

## 1. Goal & Base Grant Value
Make BaseTree the fastest no-code way for any `.base.eth` owner to **monetize their AI agent with Coinbase/Base's `x402` protocol** in 60 seconds:
- Owners assign a Base USDC price (e.g., `$0.10`, `$0.50`, `$2.00` USDC) to any custom AI skill (e.g. `/audit-review`, `/alpha-brief`, `/book-intro`, `/gated-playbook`) or gated link block, stored on-chain inside `xyz.basetree.ai`.
- When a human visitor or external AI agent invokes a paid skill without a valid payment proof, `/api/ai/chat` (and `/api/agent/[name]/mcp`) responds with **`HTTP 402 Payment Required`** + standard `x402` payment requirement headers/payload targeting the owner's verified Base USDC receiving address.
- Inside BaseTree chat, the visitor sees an inline **x402 Unlock Card** (showing Base USDC amount, TokenLogo, recipient Basename, and 1-click Pay with OnchainKit + ERC-8021 Base Builder Code `bc_5fe0nhow`). Once settled on Base, the tx hash / payment proof is verified on-chain on Base Mainnet and immediately streams the unlocked AI skill response!

## 2. Related Section Polish (Studio Skills Pricing & Checkout UX)
- **Studio AI Agent → Custom Skills section (`ManageAiAgent.tsx`):**
  - Add clean per-skill **Monetization Toggle** (`Free` vs `Paid via x402 USDC on Base`) with preset price pills (`$0.10`, `$0.50`, `$1`, `$5`) and custom USDC input.
  - Display clear payout address preview (`Payouts go 100% directly to 0x... on Base`) and a `402` badge on monetized skills in both Studio and the public `/` Skills Menu (`ChatSkillsMenu.tsx`).
- **Chat Skills Menu (`ChatSkillsMenu.tsx`):**
  - Show crisp `$X.XX USDC` pills on paid skills so visitors know before running them.
- **Public Profile Agent Card (`agent.json` from Task 01):**
  - Advertise `x402` pricing metadata on paid skills so external agent clients know the exact Base USDC price automatically!

## 3. Technical Scope & Files
- **Config Schema:** Extend `OwnerSkillDef` in `core/lib/ai/config.ts` with optional `priceUsdc?: string` and `x402Enabled?: boolean` (backward-compatible with existing `xyz.basetree.ai` records).
- **x402 Verifier & Challenge Builder:** `core/lib/x402/index.ts`:
  - `buildX402Challenge({ recipient, amountUsdc, resource, description })` — builds standard Base Mainnet (`8453`) USDC (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) payment requirement.
  - `verifyBaseUsdcPaymentReceipt({ txHash, expectedRecipient, minAmountUsdc })` — reads Base Mainnet receipt via `viem`, parses ERC-20 `Transfer(address,address,uint256)` logs on canonical Base USDC, verifies recipient, minimum amount (6 decimals), confirmation status, and replay-guards `txHash` per skill invocation!
- **API Enforcement:** Enforce `HTTP 402` challenge in `pages/api/ai/chat.ts` (and `pages/api/agent/[name]/mcp.ts`) when a paid skill is invoked without a verified `X-PAYMENT` / `paymentTxHash` proof.
- **Inline x402 Unlock Card:** Add `x402_unlock` card type in `core/lib/ai/tools/types.ts` + `components/Profile/ChatBlockCards.tsx` that executes Base USDC `transfer` with `dataSuffix: BASE_BUILDER_DATA_SUFFIX` and automatically re-triggers the unlocked skill once confirmed!

## 4. Security & Trust Boundaries
- **Fail-closed verification:** Never unlock a paid skill based on client-asserted `"paid: true"`. Always verify the Base USDC `Transfer` event log directly against Base Mainnet RPC (`status === "success"`, exact USDC contract address, exact recipient, `value >= requiredUnits`).
- **Replay protection:** Track consumed `txHash` values so one payment cannot be replayed across unrelated requests.
- **Non-custodial:** 100% of USDC settles directly from visitor to Basename owner's wallet on Base.

## 5. Required Automated Tests
- `core/lib/x402/__tests__/x402.test.ts`:
  - Challenge generation encodes exact Base chainId `8453`, Base USDC address, and atomic 6-decimal units (`$0.25` → `250000`).
  - Receipt verifier accepts valid Base USDC Transfer log to recipient with sufficient amount.
  - Receipt verifier rejects: wrong token contract, wrong recipient, underpayment, reverted tx, and replayed `txHash`.
- `core/lib/ai/__tests__/config-x402.test.ts` — validates `normalizeAiConfig` sanitizes negative/invalid prices and preserves valid USDC pricing cleanly.

## 6. Definition of Done
- [ ] `core/lib/x402/index.ts` implemented with fail-closed Base USDC log verification & replay guard.
- [ ] `POST /api/ai/chat` returns `HTTP 402` with valid `x402` challenge when paid skill is invoked unpaid, and unlocks when valid proof is supplied.
- [ ] Studio Skills editor & `ChatSkillsMenu.tsx` polished with pricing badges and 1-click unlock card.
- [ ] All automated tests pass + `npx tsc --noEmit` exits `0` + live verification passes.
- [ ] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
