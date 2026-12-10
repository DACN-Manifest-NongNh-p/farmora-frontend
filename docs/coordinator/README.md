# Coordinator Flow

How this role fits into the whole system, and the demo order for all roles: [system flow and demo script](../system/README.md).

Access: all `/coordinator` routes require the Keycloak `COORDINATOR` role (see auth docs in the `farmora-backend` repository, `docs/auth/README.md`, section *Frontend routing by role*).

## The coordinator's job

The coordinator is Farmora staff. Following the BRDs in `docs/analysis`, the coordinator:

- **Verifies** supplier identities, production areas (including PUC) and buyer business profiles (B0, B0-Buyer). Only a coordinator decides a verification: verify, ask for more information, or reject, always with a note (BR-B0B-06, BR-B0B-09).
- **Monitors matching sessions** (B3.3): session results, clearing prices and the order book. The coordinator does not decide normal match results; only exceptions, with a reason (BR-B3.3-29).
- **Follows transactions** through term sheet, contract, transportation, tracking, acceptance and settlement (B4–B8), and steps in when a deadline passes or a side asks for help.
- **Keeps the logistics partner directory** (B5, BR-B5-07). The directory is reference and contact information only: no quotes, no booking, and partners have no accounts (BR-B5-05, BR-B5-06).
- **Handles cases** the two sides raise: term sheet disagreements, rejected contracts, transport incidents, acceptance disputes, settlement and payment problems.

The coordinator does **not** choose mechanisms or partners for users, match trades by hand, hold stock, take deposits or dispatch carriers. There is no rescue or redistribution flow.

## Pages

| Route | Page |
|---|---|
| `/coordinator` | Overview: open verification requests, open cases, today's sessions, transactions that need attention |
| `/coordinator/verification` | Verification queue (open / decided). `?open=<id>` opens a request. Panels for identity, production area (with the PUC and field check) and buyer profile (business first, then representative) |
| `/coordinator/sessions` | Today's session slots, match results from both sides, clearing prices per group, the order book |
| `/coordinator/transactions` | Every transaction with its B4–B8 step, who must act next, and its history |
| `/coordinator/cases` | Open and resolved cases; resolving an acceptance case records the agreed accepted quantity |
| `/coordinator/logistics` | Logistics partner directory: add, edit, activate or deactivate partners |

## Where the data comes from

- **Verification:** `lib/verificationStore.ts`, a shared queue. Buyers and suppliers submit with `submitVerification`; the coordinator decides with `decideVerification`; each area applies decisions it sees (`applyVerificationDecisions`). Open the buyer or supplier area in another tab to watch the result arrive.
- **Transactions and cases:** `lib/fulfilmentStore.ts`, shared with the buyer and supplier areas. A case opens when a side reports a contract issue, escalates a transport incident, disputes an acceptance result or disputes a settlement. Overdue payment obligations are flagged on the transaction.
- **Sessions:** the buyer and supplier stores and the matching engine in `Buyer/model/engine.ts`.

All demo state is kept in localStorage; **Reset demo data** in the profile menu clears it.

## Code map

```
Coordinator/
  CoordinatorLayout.tsx   sidebar, notifications (open requests and cases), PartyDrawer
  CoordinatorPages.tsx    Home, VerificationQueuePage, SessionsPage, TransactionsMonitorPage, CasesPage, LogisticsDirectoryPage
  sections/AreaSidebar.tsx
  data/theme.ts
  styles/Coordinator.css
```
