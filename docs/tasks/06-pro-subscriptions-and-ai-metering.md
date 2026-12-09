# Task 06 — BaseTree Pro Subscriptions & Free Tier AI Metering

**Status:** `planned`  
**Priority:** P1 (Sustainable On-Chain Revenue + Base Grant Traction)  
**Target Branch:** `feat/pro-subscriptions-and-ai-metering`

---

## 1. Goal & Base Grant Value
Establish a clean, on-chain-native **Free vs. BaseTree Pro** model paid in **Base USDC** (with ERC-8021 Base Builder Code `bc_5fe0nhow` attached to every subscription tx) while keeping core on-chain Basename ownership, editing, and minting **100% free with 0% markup**:

- **Core Principle:** Never paywall reading/editing standard Basename ENS records, links, socials, multichain wallets, or Basename registration (0% markup). Meter only server-hosted AI compute, deep multi-source tools, custom webhooks, and zero-fee monetization perks.
- **Free Tier Quota:** Max **30 visitor AI messages / month** per Basename (plus 3 free Studio AI Copilot generations and 1 custom `/skill`). Once a Basename reaches its 30-message monthly cap, the public profile stays 100% functional (all links, socials, wallets, and Multichain Pay remain open), and the AI card displays a clean upgrade prompt (or BYOK option).

## 2. Free vs. BaseTree Pro Matrix

| Capability | **Free Tier** | **BaseTree Pro** (`$9/mo` or `$79/yr` in Base USDC) |
|---|---|---|
| **Core Basename Profile & Studio** | Unlimited bio, avatar, socials, links, EVM/Solana/BTC wallets, basic themes, 1-click Base saves | Premium theme presets, custom CSS/accent themes, hide `"Powered by BaseTree"` footer badge |
| **Basename Registration (`/app` & Chat)** | **0% markup** (exact Base registrar ETH price) | **0% markup** (exact Base registrar ETH price) |
| **Public Profile AI Agent (`/api/ai/chat`)** | **Max 30 visitor messages / month** per Basename (or BYOK owner API key for unlimited) | **Unlimited (2,000+/mo fair-use) hosted AI messages** + priority fast model tier |
| **Built-in AI Tools** | Profile Brief (`/intro`), Links & Socials, Multichain Checkout (`/pay`) | Full **DeBank Portfolio** (`/holdings`), **5-Chain + X/Farcaster/GitHub Activity Digest** (`/activity`), **Live Web Search** (`/research`) |
| **Custom Skills & Webhook Tools** | Up to **1 custom `/skill`**, `0` custom webhook APIs | **Unlimited custom `/skills`** + **Custom HTTPS Webhook Tools** |
| **Studio AI Builder Copilot** | **3 free generations** | **Unlimited** generations, rewrites & web research |
| **Agent Endpoints (Task 01)** | Public `llms.txt` + basic `agent.json` | Full **Hosted MCP Server** with higher rate limits + custom tools exposed |
| **`x402` Paid Skills & Deal Desk (Tasks 02 & 05)** | Standard platform fee (e.g. `5%`) | **0% BaseTree platform fee** + priority Telegram/Discord/Webhook Deal Desk delivery |
| **Gasless Paymaster Saves (Task 04)** | First 2 saves sponsored on Base | Unlimited sponsored gasless Studio saves on Base |

## 3. Technical Scope & Files
- **Tier & Entitlements Engine:** `core/lib/billing/plans.ts` (`FREE_MONTHLY_CHAT_LIMIT = 30`, `FREE_COPILOT_LIMIT = 3`, `FREE_CUSTOM_SKILLS_LIMIT = 1`, `PRO_MONTHLY_USDC = "9"`, `PRO_ANNUAL_USDC = "79"`, feature gate helpers `getPlanEntitlements(plan)`).
- **Usage Metering & Pro Status Store:** `core/lib/billing/usage.ts` (tracks monthly per-Basename visitor chat count `YYYY-MM` and verifies active on-chain Base USDC Pro subscription receipts in Postgres / Vercel Postgres with safe in-memory fallback in local dev).
- **On-Chain Base USDC Subscription Checkout:**
  - `pages/api/billing/status.ts` (`GET ?name=...`) — returns current plan (`free` | `pro`), `expiresAt`, and `monthlyMessagesUsed / 30`.
  - `pages/api/billing/activate.ts` (`POST { name, plan: "monthly" | "annual", txHash }`) — fail-closed verification of Base Mainnet USDC `Transfer` log to `BASETREE_TREASURY_ADDRESS` for `>= $9` / `>= $79` USDC, replay-guarded by `txHash`, activates Pro for 30 / 365 days!
- **API Enforcement:**
  - `pages/api/ai/chat.ts`: checks monthly quota (`30/mo` on Free); when exceeded returns structured `quota_exceeded` event (`remaining: 0, limit: 30, upgradeUrl`) cleanly without breaking the profile page.
  - `pages/api/ai/studio-assist.ts`: checks Free copilot quota (`3` uses).
- **UI Polish:**
  - Upgrade / Pro Status card in Studio (`components/manage/ManageProBanner.tsx`) showing live usage meter (`14 / 30 free AI messages this month`) and 1-click **Upgrade to Pro (9 USDC on Base)** modal with ERC-8021 `bc_5fe0nhow` suffix.
  - Clean quota banner inside `components/Profile/AiAssistant.tsx` when a Free profile hits 30/30 messages.

## 4. Security & Trust Boundaries
- **Fail-closed payment verification:** Always verify Base Mainnet USDC `Transfer` event logs directly on-chain (`status === "success"`, exact canonical Base USDC contract, exact treasury address, exact minimum 6-decimal amount, unique unconsumed `txHash`).
- **Never lock out on-chain profile editing:** Free users retain 100% access to edit and save their Basename resolver records forever.

## 5. Required Automated Tests
- `core/lib/billing/__tests__/plans.test.ts` — validates Free tier limits (`30` monthly messages, `3` copilot runs, `1` custom skill), Pro unlocks, and zero Basename markup constants.
- `core/lib/billing/__tests__/activate.test.ts` — validates Base USDC receipt verification (accepts valid `9` / `79` USDC transfer; rejects underpayment, wrong token, wrong recipient, reverted tx, replayed `txHash`).

## 6. Definition of Done
- [ ] `core/lib/billing/plans.ts` & `usage.ts` implemented with exact `30/month` Free visitor chat cap.
- [ ] On-chain Base USDC Pro checkout + fail-closed verifier (`/api/billing/activate` & `/api/billing/status`) live and tested.
- [ ] Studio usage meter & Upgrade modal + graceful `AiAssistant.tsx` quota UX shipped.
- [ ] Automated tests pass + `npx tsc --noEmit` exits `0` + live verification passes.
- [ ] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
