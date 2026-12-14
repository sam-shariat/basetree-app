# 15 — Base private payments feasibility

Status: research_complete; implementation blocked on early access, supported deployment/SDK and custody-compatible operator design.

## Scope
Assess the linked Base Ledgers system for private tips/donations.

## Architecture
Preserve wallet confirmation, no key custody, Base Builder attribution and on-chain token decimals. Distinguish ledger transfers from public deposits/withdrawals and existing direct transfers.

## Studio/UI Polish
No privacy promise or toggle without a supported, verified settlement path.

## Required Tests
Documentation and current payment implementation review; identify access/network/SDK and custody blockers. Any implementation would require automated and live test-network verification.

## Definition of Done
Sourced feasibility decision and concrete prerequisites; no unsupported privacy claims or fund movements.

## Findings — 14 December 2026

**Decision: feasible as a separate ledger product after access and custody design; no verified drop-in integration for today’s direct tips.** No transaction code or privacy toggle added.

Base describes Ledgers as early access, with an operator-controlled Portal, ledger-level KYC/compliance and a separate managed-service option. Internal balances/counterparties can remain off public explorers. This is a different settlement path from our current wallet-to-recipient transfers. The published overview points to mock demos and Vibenet examples; it does not establish a production Portal/SDK deployment available to this app. [Base private transactions](https://docs.base.org/get-started/private-transactions).

| Flow | What remains public / private |
|---|---|
| Deposit | Asset, amount and submitting sender public; ledger recipient encrypted. [Deposit guide](https://docs.base.org/build-on-base/ledgers/deposit). |
| Internal transfer | Sender, recipient, amount and activity stay within the ledger. Operator still maintains its records. [Transfer guide](https://docs.base.org/build-on-base/ledgers/transfer). |
| Withdrawal | Public asset/amount and payout address must be understood separately from hidden ledger account attribution; verify exact release behavior with operator SDK. [Withdrawal guide](https://docs.base.org/build-on-base/ledgers/withdraw). |

Current `components/Profile/PaymentModalContent.tsx` sends native assets or ERC-20 transfers directly, with wallet confirmation and Base Builder suffix; its encoding path checks token decimals. Swaps and x402 receipt verification also expect public settlement. Private-ledger transfers cannot simply reuse public Transfer-log receipt verification. No existing public receipt should be relabeled private.

Concrete prerequisites:

1. Get early access and documented supported networks/assets, contract deployments, API/SDK, authentication, user-wallet authorization and production availability. Do not assume Vibenet means Base mainnet support.
2. Select an operator model. BaseTree-controlled pooled contracts/bookkeeping would require changing our current no-custody boundary; evaluate a service where users retain appropriate authority, and document who controls withdrawals and sees identities. A provider-managed service does not automatically satisfy our architecture. [Managed product overview](https://docs.cdp.coinbase.com/payments/overview).
3. Establish recipient enrollment, eligibility/geography/KYC, fees/limits, account recovery and withdrawal guarantees. Availability and commercial terms are not published as a generic free RPC feature.
4. Design explicit deposit → ledger payment → withdrawal UX, with an accurate disclosure for each step. Preserve wallet confirmations and Builder suffix on Base writes; verify suffix compatibility with the actual Portal calls.
5. Implement a separate settlement adapter, signed callbacks/status verification, replay protection, cancellation/timeout recovery and ledger-specific receipts. Keep balances, credentials and identities out of public profile/IPFS/agent discovery.
6. Test a complete wallet-confirmed path with authorized test accounts, inspect public chain exposure, verify recoverability and demonstrate that neither the app nor AI can unilaterally move user funds. Only then enable a private donation mode.

Budget cannot be quoted from these high-level docs. After access, reserve an initial 3–5 engineering days for SDK/custody feasibility, followed by a separately scoped integration; custody/compliance/operator work can dominate UI work. No funds moved and no vendor contacted. Research completion does not mean payment integration completion.
