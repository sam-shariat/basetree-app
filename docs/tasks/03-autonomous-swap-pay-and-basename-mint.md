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
2. **Inline Basename Availability Check & Mint Card inside Chat:**
   - Visitors on the Homepage Hero or any profile can ask `"Is satoshi.base.eth available?"` or `"Help me pick and register a Basename for my AI project"`.
   - New tool `check_basename_availability` checks live Base Registrar availability + official Base registration price (1-year ETH cost) directly on Base Mainnet and renders an inline **Claim Basename Card** (showing availability status, 1-year ETH price, and a direct button to mint/claim).

## 2. Related Section Polish
- **Payment Modal (`PaymentModalContent.tsx`):** Add a subtle **"Paying from another token?"** tab/toggle that links straight into Swap-to-Pay quoting when a user's balance in the target token is `0`.
- **Homepage Hero (`HeroSection.tsx`):** Add a starter prompt chip `"Check if myname.base.eth is available"` and `"Swap ETH → pay 10 USDC on Base"` to showcase both capabilities immediately on landing.

## 3. Technical Scope & Files
- **Swap-to-Pay Quote Engine:** `core/lib/payments/swapQuote.ts` + `pages/api/payments/swap-quote.ts` (LI.FI `/v1/quote` with strict slippage cap, recipient verification, and on-chain decimals check).
- **Basename Availability & Price Reader:** `core/lib/basenames/availability.ts` (reads Base Mainnet RegistrarController `available(name)` & `registerPrice(name, duration)` directly via `viem`).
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
