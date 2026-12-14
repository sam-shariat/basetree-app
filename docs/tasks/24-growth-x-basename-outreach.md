# Task 24 — Growth Playbook: X Bio `.base.eth` Targeting & `$10` X Developer Strategy

**Status:** `planned` · **Priority:** `P1` · **Track:** Growth / Distribution

## 1. X API v2 Economics & Automation Rules (Verified 2026)
Before writing any script or spending the `$10` X Developer credit balance, anchor on X's current pay-per-use pricing and strict enforcement policies:

### A. X API v2 Pay-Per-Use Rate Card (Legacy tiers phased out)
| Action | Cost | What `$10` buys alone | Rate Limit |
|---|---|---|---|
| **User / Profile Read** (`users/by/username`, bio lookup) | `$0.010 / user` | `1,000` profiles | ~300 req / 15m |
| **Post Read** (search / timeline read) | `$0.005 / post` | `2,000` posts | Varies by endpoint |
| **Post Create (Text / URL)** | `$0.015` (text) · `$0.200` (with URL) | `666` text posts · `50` URL posts | App-scoped |
| **DM Event Create (`POST /2/dm_conversations/...`)** | `$0.015 / DM` | `666` DMs | `15 / 15m` per user · `1,440 / 24h` app |

### B. Critical Compliance Warning — Never Automate Cold DMs
- X's **Automation Rules & Authenticity Policy** explicitly ban **scrape-to-DM pipelines** (searching/looking up user bios and feeding them into automated outbound DMs) and unsolicited automated promotional DMs.
- **Automated DMs are permitted ONLY** for inbound-initiated conversations (user DMs first) or explicitly opted-in workflows, with an immediate opt-out.
- **Practical deliverability problem too:** Most crypto builders on X restrict DMs to verified accounts or route cold DMs from non-mutuals into hidden **Message Requests** that go unread.
- **Consequence of violating:** Rapid account lock, permanent X suspension (destroying `@basetree` / founder distribution), and API credential revocation.

---

## 2. Recommended High-ROI Strategy: `$0` On-Chain Discovery + Targeted `$10` X Credit Usage + Warm Human Outreach

### Step 1 (`$0` Cost) — Build the Highest-Intent Target List Directly From Base On-Chain Events
Instead of burning paid X API reads searching blindly for `.base.eth` bios:
1. Query Base L2Resolver (`0xC6d566A56A1aFf6508b41f6c90ff131615583BCD`) `TextChanged` logs (or Dune Analytics Base Basenames dataset) where `key = "com.twitter"` (plus Farcaster `xyz.farcaster` / GitHub `com.github`).
2. Filter to Basename holders whose **ENS `com.twitter` is set**, **do NOT yet have `xyz.basetree.blocks` or `xyz.basetree.ai` configured**, and have active Base transactions in the past `30–90` days.
3. Because BaseTree resolves *every* `.base.eth` live automatically without signup, **their AI profile already works today** at `https://basetree.app/<name>.base.eth`!

### Step 2 (Spend `$10` X Developer Credits Smartly — Read/Qualify + Opt-In Only)
Split the `$10` budget strictly on high-signal intelligence and opted-in workflows:
- **`$4.00` (`400` User Reads @ `$0.010`):** Enrich the top `400` on-chain `.base.eth` handles via batched `GET /2/users/by?usernames=...&user.fields=description,public_metrics,most_recent_tweet_id`. Filter for:
  - `.base.eth` in bio or active crypto/Base builder bio
  - `300–25,000` followers (highest reply rate; accounts >100k ignore cold pitches, <100 often inactive)
  - Posted within the last `14` days
- **`$2.00` (`400` Post Reads @ `$0.005`):** Monitor real-time intent tweets (recent search for `"base.eth"`, `"basename"`, `"onchain profile"`, `"linktree crypto"`) so you reply first while buyers have active intent.
- **`$4.00` (`~260` Opt-In DMs / Replies):** Reserve strictly for **opted-in** users who reply to an interactive X offer thread (below), triggered by consent rather than cold scraping.

### Step 3 — Convert Without Spam: 3 Highest-Converting Playbooks
1. **Opt-In Giveaway / "Live Preview Drop" Thread (Best ROI + 100% X-Compliant):**
   - Post a short demo video of an AI Basename agent answering *"What has X been doing on Base?"*, paying USDC multi-chain, and receiving a Request Inbox message.
   - **Offer:** *"Drop your `.base.eth` below — first 50 builders get a custom setup check + 100 bonus AI message credits on basetree.app."*
   - Wait for replies, send an opted-in DM or reply with their **already-live URL** (`https://basetree.app/<theirs>.base.eth`) and pre-filled screenshot! (Once Task 23 Referral Credits ship, you can gift bonus credits via referral claim too.)
2. **Public Value Replies (Zero Link in Initial Reply):**
   - When an active Base builder posts about a launch, project, or Base grant, reply thoughtfully (no link in tweet 1 to avoid X heavy-ranker link penalty) OR showcase 1 real BaseTree insight from their Basename page. Follow up only if they engage.
3. **Human Warm DMs (10–15/day Max, Personalized):**
   - Only DM builders who follow you back or liked/replied to a thread, OR verified active Base Ecosystem founders/devs from your `400`-account qualified list manually from founder account `@SamyWalters` / official account.
   - **High-converting 3-line offer template (human-written, not bot copy):**
     > *"Hey [Name] — saw [specific thing they shipped] + your `[name].base.eth` on Base. Every `.base.eth` resolves into an AI profile + Request Inbox automatically on BaseTree, so yours is already live here: `basetree.app/[name].base.eth`. Happy to hook you up with extra free monthly AI message credits (or 1 month Pro) if you want to customize it and tell me what's missing."*
4. **Farcaster `/base` + `/explore` Builder Spotlights:**
   - Curate 10 active builders weekly on `/explore` (`core/lib/explore/featured.ts`), tag them on Farcaster & X when added (ego-bait + real utility), and pair with `basetree.app/<name>?ref=<name>` so their audience brings the next cohort.

## 3. Funnel Tracking & Weekly KPIs
Track strictly inside existing analytics (`@vercel/analytics` + Redis referral/usage metrics from Task 20 & Task 23):
- `outreach_qualified_list_size` (target: `400` active `.base.eth` builders)
- Profile views generated on targeted unconfigured `.base.eth` pages
- Studio wallet connects (`https://basetree.app/name/<name>.base.eth`)
- On-chain profile saves (`Publish` tx with Builder Code `bc_5fe0nhow`)
- Referral credits claimed (Task 23) + conversion to BaseTree Pro (`$9/mo USDC`)

## Definition of Done
- [ ] Optional internal CLI/script (`scripts/discover-basename-x.mjs`, read-only!) documented/implemented if desired to match on-chain `com.twitter` Base L2Resolver events against `$4` batched X User Reads—strictly read-only, never sending DMs automatically.
- [ ] First batch of `50–100` active `.base.eth` builders qualified and contacted via opted-in thread + personalized human outreach.
- [ ] Weekly conversion metrics reviewed after 14 days before allocating further ad/X credit spend.
