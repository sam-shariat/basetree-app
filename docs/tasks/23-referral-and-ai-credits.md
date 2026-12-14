# Task 23 — Referral Program & AI Message Credit System

**Status:** `done` · **Priority:** `P1` · **Track:** Growth + AI Metering

## 1. Objective & Viral Loop
Turn every BaseTree Basename (`basetree.app/<name>.base.eth`) into an organic distribution engine where users earn bonus visitor AI message credits (`1 credit = 1 visitor AI message` beyond the `30/mo` Free allowance) by referring other Basename owners who activate on-chain.

```
[Share link / Powered by BaseTree]
  -> https://basetree.app/?ref=<referrer.base.eth> (30-day attribution in bt:ref)
  -> Friend connects wallet + mints Basename (/app) OR publishes BaseTree profile (/name/...)
  -> On-chain Base tx verified (POST /api/referrals/claim)
  -> Referrer gets +50 AI message credits · Friend gets +30 bonus AI message credits
  -> Bonus credits sit alongside monthly allowance and unlock extra visitor chat volume
```

## 2. Incentive Design & Tiered Rewards
- **Double-sided reward (1 Credit = 1 Visitor AI Message):**
  - **Referrer:** `+50` rollover AI message credits per qualified referral (anti-abuse cap: `1,000` active bonus credits on Free tier; uncapped or higher ceiling on Pro).
  - **Referred creator:** `+30` bonus AI message credits immediately on qualification (doubles month 1 capacity from `30` to `60` AI messages).
- **Tiered milestone bonuses:**
  - **3 qualified referrals:** `+100` bonus AI message credits.
  - **5 qualified referrals:** `1` free month of BaseTree Pro (or `+300` credits if Pro is already active).
- **Attribution window:** `30` days, first-touch via `?ref=<basename>` query param persisted in `bt:ref` cookie + `localStorage` (stripped of XSS/invalid chars via `normalizeBillingBasename`).

## 3. Anti-Sybil Activation Rules (Fail-Closed)
Credits must NEVER be granted on raw page visits or unsigned clicks. A referral becomes **qualified** only when ALL 4 checks pass on the server:
1. **No self-referrals:** `referredBasename !== referrerBasename` and `referredWallet.toLowerCase() !== referrerWallet.toLowerCase()`.
2. **Real Base L2 ownership:** Both `referrerBasename` and `referredBasename` resolve valid owners on Base via `getBasenameOwnership` / `getBasenameAddress` (`core/lib/ens.ts`).
3. **On-chain activation proof (`txHash`):** The referred user submits a Base Mainnet (`8453`) `txHash` whose receipt (`status === "success"`) settles either:
   - a Basename registration (`/app` registrar), OR
   - a BaseTree L2Resolver profile publish (`setText` / `multicall`, checked for `BASE_BUILDER_DATA_SUFFIX` `bc_5fe0nhow` or Base PublicResolver target).
4. **One-time uniqueness & replay guards:**
   - One referral reward per `referredBasename` forever (`bt:ref:claimed:<referredBasename>`).
   - One referral reward per `referredWallet` forever (`bt:ref:wallet:<referredWallet>`) so buying 10 cheap `.base.eth` names from one wallet cannot farm credits.
   - `bt:ref:tx:<txHash>` replay guard + per-IP rate limit on `POST /api/referrals/claim`.

## 4. Storage, Quota Drawdown & Code Architecture
### A. Storage & Helpers (`core/lib/billing/referrals.ts` + `core/lib/billing/usage.ts`)
- Extend `BillingStore` (Upstash Redis + `.basetree-data/billing.json` + in-memory test store) with:
  - `bt:ref:credits:<basename>`: current rollover bonus AI message credit integer.
  - `bt:ref:claimed:<referredBasename>`: `{ referrer, referredWallet, txHash, claimedAt }`.
  - `bt:ref:wallet:<referredWallet>`: `{ referrer, referredBasename, claimedAt }`.
  - `bt:ref:stats:<referrerBasename>`: `{ qualifiedCount, totalEarned, totalUsed, tierRewarded }`.
  - `bt:ref:tx:<txHash>`: replay guard key.
- Extend `BasenameBillingStatus` in `core/lib/billing/usage.ts` to return:
  - `bonusCredits: number`
  - `totalRemainingMessages: number` (`chatRemaining + bonusCredits`)
  - `referralStats: { qualifiedCount: number; totalEarned: number; nextTierTarget: number }`

### B. Atomic Consumption Order (`checkAndConsumeChatQuota`)
Modify `core/lib/billing/usage.ts` and `pages/api/ai/chat.ts`:
1. Consume monthly tier allowance first (`chatUsed < chatLimit`: `30/mo` Free, `2,000/mo` Pro).
2. When `chatUsed >= chatLimit` and `bonusCredits > 0`, atomically decrement `bonusCredits` by `1` (`GET`/`DECR` Lua/atomic guard so concurrent visitor bursts cannot spend negative credits) and allow the chat message (`source: "referral_credit"`).
3. Only return HTTP `429` when `chatUsed >= chatLimit && bonusCredits <= 0`.
4. Update `monthlyQuotaMessage` in `core/lib/billing/plans.ts` so the exhaustion notice tells owners they can **refer friends (+50 AI messages each)** or upgrade to BaseTree Pro.
   *(Prerequisite fix from worktree review: make both `checkAndConsumeChatQuota` and bonus credit consumption atomic rather than `getCounter` + `incrementCounter`.)*

### C. API Endpoints
- `GET /api/referrals/status?name=<basename>`: returns canonical share URL (`${SITE_URL}?ref=<basename>`), `bonusCredits`, `qualifiedCount`, `totalEarned`, and tier progress.
- `POST /api/referrals/claim`: validates `{ referrer, referredBasename, referredWallet, txHash }`, checks Base receipt & ownership, enforces Sybil guards, awards `+50` / `+30` credits (plus milestone bonus at 3 / 5 referrals), and returns updated balances.

## 5. UI Touchpoints
1. **Capture `?ref=` globally (`pages/_app.tsx` or `components/sections/HeroSection.tsx`):** Persist valid `?ref=` Basename in `localStorage` + `bt:ref` cookie (`30d` TTL) without blocking page render.
2. **Claim Trigger in Mint & Studio Publish Flows (`components/claiming/RegisterBasenameCard.tsx` & `pages/name/[name].tsx`):** Automatically call `POST /api/referrals/claim` right after a successful Basename registration or first BaseTree publish tx confirms when `bt:ref` exists, then show a toast/celebration banner (`+30 bonus AI messages unlocked!`).
3. **Referral & Credits Card (`components/manage/ManageProBanner.tsx` / `components/studio/AgentInsightsCard.tsx`):**
   - Display `Monthly Allowance` (`used / 30`) + `Referral Bonus Credits` (`bonusCredits`) clearly.
   - Show 1-click **Copy Referral Link**, pre-filled **Share on X** button, and tier progress bar (`Next reward at 3 referrals`).
4. **Product-Embedded Viral Footer (`pages/[name].tsx` / `components/Profile/Preview.tsx`):** Append `?ref=<domainName>` to the `"Powered by BaseTree"` link on every public profile.

## 6. Verification & Required Tests
- Create `core/lib/billing/__tests__/referrals.test.ts`:
  - Rejects self-referral (same wallet or same Basename).
  - Rejects second claim from same `referredWallet` or `referredBasename`.
  - Rejects failed/non-Base `txHash` and replayed `txHash`.
  - Grants `+50` referrer and `+30` referred credits on valid claim + fires tier bonus at 3 and 5 referrals.
  - Verifies drawdown order: monthly `30` messages first, then `bonusCredits`, then fail-closed `429` at zero.
- Run `npx tsc --noEmit`, `yarn test`, `yarn build`, and live curl/fetch checks on `/api/referrals/status` and `/api/ai/chat`.

## Definition of Done
- [x] Referral store, atomic drawdown, `/api/referrals/status`, `/api/referrals/claim`, UI cards, and footer `?ref=` shipped.
- [x] Unit tests in `referrals.test.ts` pass (`yarn test`: `144/144`) alongside `npx tsc --noEmit` (`0` errors), `yarn build`, and live `/api/billing/status` + `/api/referrals/status` checks.
- [x] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
