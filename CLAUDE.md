# CLAUDE.md — BaseTree

Read and follow [AGENTS.md](./AGENTS.md) as the canonical engineering rulebook for this repository.

Quick checklist before every turn:
1. Check `docs/HANDOFF.md` and `docs/tasks/BOARD.md` before starting work.
2. Add unchecked deliverables to `docs/HANDOFF.md` before editing code; mark `[x]` only after code + automated tests + `npx tsc --noEmit` + live verification pass.
3. Respect all trust boundaries in `AGENTS.md` (non-custodial writes, ERC-8021 `bc_5fe0nhow` suffix, on-chain `decimals()` check, `<untrusted_data>` wrapping, zero `.env` exposure, zero hardcoded `basetree.xyz`).
4. Write automated tests and update the corresponding `docs/tasks/<task>.md` file for every feature built.
5. Canonical web origin defaults to `https://basetree.app`; derive links from `SITE_URL` / `SITE_URL_SHORT` and preserve `xyz.basetree.*` on-chain record keys.
