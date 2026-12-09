# Task 01 — Every Basename = Discoverable Agent (`agent.json`, MCP, `llms.txt`) + Studio AI & Skills Tab Polish

**Status:** `planned`  
**Priority:** P0 (Base Grant Core Infrastructure)  
**Target Branch:** `feat/basename-agent-endpoints`

---

## 1. Goal & Base Grant Value
Turn every `.base.eth` Basename into a **machine-discoverable, verifiable AI Agent** automatically — even for owners who have never logged into BaseTree. External AI agents (Claude, Cursor, ChatGPT, Coinbase AgentKit, OpenClaw) can discover any Basename's identity, verified wallets, links, skills, and capabilities via three open standards:

1. **A2A Agent Card** — `GET /api/agent/[name]/agent.json` (and `/.well-known/agent.json` for BaseTree itself)
2. **Read-Only MCP Endpoint** — `POST /api/agent/[name]/mcp` (Streamable JSON-RPC 2.0 MCP server exposing `get_profile`, `get_wallets`, `get_recent_activity`, `get_portfolio`, `list_skills`, plus owner-defined read-only webhook tools)
3. **Structured `llms.txt`** — `GET /api/agent/[name]/llms.txt` (rewritten cleanly from `/{name}/llms.txt`)

## 2. Related Section Polish (Studio `AI Agent` & `Skills` Tab)
While implementing this task, thoroughly polish `components/manage/ManageAiAgent.tsx` and `components/manage/ManageSkills.tsx`:
- **Studio AI Agent Tab (`ManageAiAgent.tsx`):**
  - Add an **"Agent Endpoints & Discovery"** card displaying live copyable URLs for this Basename's `agent.json`, `MCP endpoint`, and `llms.txt` with one-click **Copy** + **Test Endpoint** preview modal.
  - Polish the **Custom Skills** editor: crisp card layout with `/command` badge, category pill, prompt preview, drag/reorder or clean edit/delete actions, and inline validation (unique `/command`, max length, character counter showing on-chain vs IPFS payload budget).
  - Polish the **Custom Webhook Tools** editor: cleaner param chips, live test result badge, and clear SSRF/read-only safety summary.
- **Studio Profile Skills Section (`ManageSkills.tsx`):**
  - Restyle `ManageSkills.tsx` to match the Obsidian `--bt-*` Studio design system (clean selectable skill tag pills, custom tag input, selected-count badge, no harsh legacy Chakra defaults).

## 3. Technical Scope & Files
- **Shared Profile Snapshot Extractor:** Extract `loadProfileSnapshot` from `pages/api/ai/chat.ts` into `core/lib/ai/profileSnapshot.ts` so Chat, A2A, MCP, and `llms.txt` share one single 60s-cached resolver reader.
- **A2A Agent Card Serializer:** `core/lib/ai/agentCard.ts` + `pages/api/agent/[name]/agent.json.ts` (and `pages/api/well-known-agent.ts` + rewrite in `next.config.js` for `/.well-known/agent.json`).
- **Per-Basename MCP Server:** `core/lib/ai/mcpServer.ts` + `pages/api/agent/[name]/mcp.ts` supporting `initialize`, `tools/list`, and `tools/call` over JSON-RPC 2.0 (strictly `read` authority only — never allows writes).
- **`llms.txt` Generator:** `core/lib/ai/llmsTxt.ts` + `pages/api/agent/[name]/llms.txt.ts` (+ `next.config.js` rewrite `/:name/llms.txt` → `/api/agent/:name/llms.txt`).
- **UI Polish:** `components/manage/ManageAiAgent.tsx`, `components/manage/ManageSkills.tsx`, and subtle "Agent Card / MCP" pill link on `components/Profile/AiAssistant.tsx`.

## 4. Security & Trust Boundaries
- MCP endpoint executes **strictly `read` tools** (`query_wallet_transactions`, `query_recent_activity`, `query_wallet_balances`, `query_wallet_nfts`, `lookup_basename`, `show_profile_blocks`, and owner read-only custom webhooks). Never expose wallet signing or mutation tools.
- Wrap external/webhook outputs in `<untrusted_data>` and preserve SSRF protection (`validateSafePublicUrl`).
- Rate-limit `/api/agent/[name]/mcp` per IP cleanly.

## 5. Required Automated Tests
- `core/lib/ai/__tests__/agentCard.test.ts` — validates A2A JSON schema fields, canonical `SITE_URL` (zero `basetree.xyz`), wallet inclusion (EVM/Solana/BTC), and owner custom skills mapping.
- `core/lib/ai/__tests__/mcpServer.test.ts` — validates JSON-RPC `initialize`, `tools/list` (verifies zero write tools exposed), `tools/call` happy path, unknown tool `-32601` error, and malformed JSON `-32700` error.
- `core/lib/ai/__tests__/llmsTxt.test.ts` — validates clean Markdown output, resolved social URLs, and safe handling of empty profiles.

## 6. Definition of Done
- [ ] `loadProfileSnapshot` extracted and shared cleanly.
- [ ] `GET /api/agent/jesse.base.eth/agent.json`, `GET /jesse.base.eth/llms.txt`, and `POST /api/agent/jesse.base.eth/mcp` verified live (`HTTP 200`).
- [ ] Studio `ManageAiAgent.tsx` (Discovery panel + Skills/Tools polish) and `ManageSkills.tsx` polished and responsive.
- [ ] Automated test suite passes (`node --test` / test runner) and `npx tsc --noEmit` exits `0`.
- [ ] `docs/HANDOFF.md` and `docs/tasks/BOARD.md` updated.
