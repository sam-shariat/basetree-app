# Task 03 — Autonomous Cross-Token Swap-to-Pay & Inline Basename Minting in Chat

**Status:** `planned`  
**Priority:** P1 (Base Liquidity + OnchainKit + Basename Growth)  
**Target Branch:** `feat/swap-to-pay-and-basename-mint`

---

## 1. Goal & Base Grant Value
Upgrade BaseTree AI Chat from plain single-token transfers into a true **Base commerce & identity engine** with two high-impact capabilities:

1. **Cross-Token / Cross-Chain Swap-to-Pay ("Pay with any token you hold"):**
   - A visitor wants to tip/pay `jesse.base.eth` `25 USDC on Base`, but they hold `ETH` on Arbitrum or `DEGEN` on Base.
   - The AI quotes a live LI.FI route (`GET /api/payments/swap-quote`) where `toAddress = recipient` (single-tx swap-and-deliver directly to the Basename owner's wallet!) and renders an inline **Swap & Pay Card** displaying source token `<TokenLogo />`, output USDC `<TokenLogo />`, exact quoted output, gas/fee estimate, and 1-click execution (with ERC-8021 Builder Code `bc_5fe0nhow` on Base).
2. **Native Basename Purchase UI on `/app` (`ClaimSection.tsx`) + Inline Chat Mint Card:**
   - Upgrade `/app` ([ClaimSection.tsx](../../components/sections/ClaimSection.tsx)) from a redirect-only availability checker into a full **in-app Basename registration & checkout UI** — AND expose the exact same registration flow inside AI chat (`check_basename_availability` tool + inline Claim Basename Card).
   - **0% Fee Markup on Basename Registration:** Charge **zero markup** on Basename minting (exact Base registrar ETH cost + ERC-8021 Base Builder Code `bc_5fe0nhow` attached for full Base attribution).
   - Use Base Mainnet's official **`UpgradeableRegistrarController` proxy** (`0xa7d2607c6BD39Ae9521e514026CBB078405Ab322`) to read `available(name)` & `registerPrice(name, duration)`, choose duration (`1–5 years`), optionally pre-initialize default BaseTree profile text records in the same `register()` transaction, and land the user directly in `/name/{label}.base.eth` Studio right after confirmation!

## 2. Related Section Polish
- **Claim Page (`/app` — `ClaimSection.tsx`):** Replace the external `Claim on Base.org` button with an inline **Register `.base.eth` Panel** (duration selector `1y / 2y / 3y / 5y`, live ETH + USD price readout, primary-name toggle, OnchainKit connect/register button with `BASE_BUILDER_DATA_SUFFIX`, tx confirmation state with 1-click **"Customize in Studio"** redirect).
- **Payment Modal (`PaymentModalContent.tsx`):** Add a subtle **"Paying from another token?"** tab/toggle that links straight into Swap-to-Pay quoting when a user's balance in the target token is `0`.
- **Homepage Hero (`HeroSection.tsx`):** Add a starter prompt chip `"Check if myname.base.eth is available"` and `"Swap ETH → pay 10 USDC on Base"` to showcase both capabilities immediately on landing.

## 3. Technical Scope & Files
- **Swap-to-Pay Quote Engine:** `core/lib/payments/swapQuote.ts` + `pages/api/payments/swap-quote.ts` (LI.FI `/v1/quote` with strict slippage cap, recipient verification, and on-chain decimals check).
- **Basename Registrar & Availability Helper:** `core/lib/basenames/registrar.ts` (reads Base Mainnet `UpgradeableRegistrarController` `0xa7d2607c6BD39Ae9521e514026CBB078405Ab322` `available(name)`, `registerPrice(name, duration)`, and builds typed `register(RegisterRequest)` calldata with optional default BaseTree resolver records and **0% markup**).
- **Claim Page UI:** `components/sections/ClaimSection.tsx` + shared `components/claiming/RegisterBasenameCard.tsx` reused in both `/app` and Chat!
- **AI Tools & Cards:**
  - `prepare_swap_payment` + `check_basename_availability` in `core/lib/ai/tools/builtin.ts` & `registry.ts`.
  - Inline `swap_payment` & `basename_availability` cards in `components/Profile/ChatBlockCards.tsx`.

## 4. Security & Trust Boundaries
- Never execute swaps server-side; return only a verified quote + transaction request for explicit user wallet signing.
- Verify `transactionRequest.to` matches LI.FI's official router allowlist and `toAddress` equals the verified Basename owner address before returning the quote.
- Enforce slippage ceiling (default `0.5%`, max `3%`) and quote expiry countdown in the UI.

## 5. Required Automated Tests
- `core/lib/payments/__tests__/swapQuote.test.ts` — validates parameter normalization, slippage clamping, recipient address verification, and graceful handling of unsupported pairs / LI.FI HTTP errors.
- `core/lib/basenames/__tests__/availability.test.ts` — validates Basename label normalization (strips `.base.eth`, rejects invalid labels `<3` chars or illegal characters) and price formatting.

## 6. Definition of Done
- [ ] `/api/payments/swap-quote` returns live LI.FI swap-and-deliver quotes with verified recipient.
- [ ] `check_basename_availability` returns live Base availability + ETH price and renders the Claim Basename card.
- [ ] `PaymentModalContent.tsx` & `HeroSection.tsx` polished cleanly.
- [ ] Automated tests pass + `npx tsc --noEmit` exits `0` + live verification passes.
- [ ] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
