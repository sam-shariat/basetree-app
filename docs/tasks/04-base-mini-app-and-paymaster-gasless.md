# Task 04 — Base Mini App (Farcaster Mini App) & Gasless Studio Saves (Coinbase Paymaster)

**Status:** `planned`  
**Priority:** P1 (Base App Distribution + Zero-Friction Smart Wallet UX)  
**Target Branch:** `feat/base-mini-app-and-paymaster`

---

## 1. Goal & Base Grant Value
Unlock native **Base App / Warpcast feed distribution** and **gasless profile onboarding**:

1. **Base Mini App (Farcaster Mini App v2):**
   - Publish `/.well-known/farcaster.json` manifest (with accountAssociation env hooks, splash screen, icon, and canonical `SITE_URL` — zero `basetree.xyz`).
   - Emit valid `fc:miniapp` / `fc:frame` meta tags on every public Basename page (`pages/[name].tsx`) and landing page (`pages/index.tsx`) so sharing any `basetree.online/{name}` URL in Base App / Warpcast renders a rich native interactive card that opens the profile & AI Agent right inside the app!
   - Initialize `@farcaster/miniapp-sdk` (`sdk.actions.ready()`) cleanly in a lightweight client provider when running inside a Mini App host (zero impact on regular desktop/mobile web).
2. **Gasless Studio Saves via Coinbase Paymaster (EIP-5792):**
   - Upgrade `saveProfile()` in `pages/name/[name].tsx` so when the connected wallet supports EIP-5792 `wallet_sendCalls` + `paymasterService` (Coinbase Smart Wallet on Base) AND `NEXT_PUBLIC_COINBASE_PAYMASTER_URL` is configured, Studio offers **1-click Gasless Save** (with `dataSuffix: BASE_BUILDER_DATA_SUFFIX`!) and seamlessly falls back to standard `writeContractAsync` on EOA wallets (MetaMask/Rabby) or when Paymaster is unconfigured.

## 2. Related Section Polish
- **Studio Top Bar & Save Confirmation (`pages/name/[name].tsx`):**
  - Show a crisp **"Gasless on Base"** pill next to **Save on-chain** when connected via Coinbase Smart Wallet with Paymaster active.
  - Add a **"Share as Base Mini App"** copy/preview action inside `components/manage/Share.tsx`.
- **Clean up legacy `pages/api/frames/index.tsx`:** Replace deprecated `basetree.xyz` / `experimental-edge` frame artifacts cleanly with modern `fc:miniapp` metadata.

## 3. Technical Scope & Files
- **Mini App Manifest:** `pages/api/well-known-farcaster.ts` + `next.config.js` rewrite `/.well-known/farcaster.json` → `/api/well-known-farcaster`.
- **Mini App SDK Bridge:** `components/Provider/MiniAppBridge.tsx` (calls `sdk.actions.ready()` safely inside try/catch when embedded in a Mini App host) mounted in `pages/_app.tsx`.
- **Meta Tag Builder:** `core/lib/miniapp.ts` (`buildMiniAppEmbedMeta({ title, imageUrl, targetUrl, buttonTitle })`) used in `pages/index.tsx` and `pages/[name].tsx`.
- **Gasless Paymaster Save Helper:** `core/lib/paymaster.ts` + `useSendCalls` / `useCapabilities` integration in `pages/name/[name].tsx`.

## 4. Security & Trust Boundaries
- Never leak private Paymaster secrets to the client; use only a domain-allowlisted Coinbase Developer Platform Paymaster proxy endpoint (`/api/paymaster` or `NEXT_PUBLIC_COINBASE_PAYMASTER_URL` restricted to BaseTree's PublicResolver contract!).
- Always preserve ERC-8021 Base Builder Code `bc_5fe0nhow` on both EIP-5792 `sendCalls` and standard `writeContractAsync` fallback.

## 5. Required Automated Tests
- `core/lib/miniapp.test.ts` — validates `/.well-known/farcaster.json` schema, `fc:miniapp` JSON payload structure, button length limits (`<= 32 chars`), and zero expired `basetree.xyz` URLs.
- `core/lib/paymaster.test.ts` — validates EIP-5792 capability detection (`paymasterService.supported === true` → gasless path; EOA / unsupported → graceful fallback to `writeContractAsync`).

## 6. Definition of Done
- [ ] `GET /.well-known/farcaster.json` returns valid Mini App manifest (`HTTP 200`).
- [ ] `pages/index.tsx` and `pages/[name].tsx` emit valid `fc:miniapp` embed metadata.
- [ ] `MiniAppBridge` runs cleanly with zero console errors in standard browsers.
- [ ] Studio `saveProfile()` uses EIP-5792 Paymaster when supported and falls back cleanly on EOA wallets.
- [ ] Automated tests pass + `npx tsc --noEmit` exits `0` + live verification passes.
- [ ] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
