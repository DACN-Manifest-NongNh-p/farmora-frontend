# Supplier Flow

How this role fits into the whole system, and the demo order for all roles: [system flow and demo script](../system/README.md).

Access: all `/supplier` routes require the Keycloak `SUPPLIER` role, and suppliers land on `/supplier` after login (see auth docs in the `farmora-backend` repository, `docs/auth/README.md`, section *Frontend routing by role*). Old `/producer/*` links redirect to the matching `/supplier` page.

A supplier is a farm household, cooperative or business that sells produce. The area follows the Farmora BRDs in `docs/analysis`:

| BRD | Scope | Pages |
|---|---|---|
| 0 B0 | Supplier onboarding, identity and production area verification | `/supplier/verification` |
| 1 B1 | Production planning | `/supplier/plans` |
| 2 B2 | Supply lot creation | `/supplier/lots` |
| 3.1 B3.1 | Buyer-led procurement: proposals, negotiation, award confirmation | `/supplier/demands` |
| 3.2 B3.2 | Supplier-led auction | `/supplier/auctions` |
| 3.3 B3.3 | Order matching: sell orders and match results | `/supplier/sell-orders` |
| 4–8 B4–B8 | Term sheet, contract, transportation, tracking, acceptance, settlement | `/supplier/transactions/:code` |

> **Status:** UI on demo data. Supplier state lives in `src/components/screens/Supplier/model/store.ts` (seeded from `model/seed.ts`) and is kept in localStorage (`farmora.supplier.v1`); **Reset demo data** in the profile menu clears it. Verification requests go to the shared queue (`lib/verificationStore.ts`) that the coordinator decides. Transactions share the B4–B8 lifecycle in `lib/fulfilmentStore.ts` with the buyer and coordinator areas. Buyers and the matching engine are simulated in the browser.

## Core rules

- **Verification gate** (BR-B0-02, BR-B0-03, BR-B0-12). A new supplier can use the basic pages, but selling (publishing lots, proposals, auctions, sell orders) needs a verified identity, and every lot must come from a verified production area. `SellingBanner` and `SellingGate` show what is missing.
- **The supplier chooses the mechanism** (BR-B3-01). There is no hold, deposit or rescue flow.
- **One quantity counter per lot** (BR-B3-05). Available, reserved and in-transaction quantities are tracked on the lot; nothing is committed twice. A proposal reserves nothing until the buyer awards it (BR-B3.1-10); a sell order reserves its quantity (BR-B3.3-28); an auction bid reserves nothing until allocation (BR-B3.2-18).
- **Both sides confirm** (BR-B3-06) within `confirmationHours` (admin rule). Declined or lapsed results release their quantity.
- **No payment on Farmora** (BR-B3-07, BR-B8-12). The supplier confirms receipt of each payment the buyer records.

## Pages

| Route | Page |
|---|---|
| `/supplier` | Today: things waiting for the supplier, next session, recent activity |
| `/supplier/verification` | Identity (documents per supplier type), production areas, PUC, verification history |
| `/supplier/plans` | Production plans on verified areas; hectares cannot exceed the area in overlapping periods |
| `/supplier/lots`, `/lots/new`, `/lots/:code`, `/lots/:code/edit` | Supply lots from a plan: quality with evidence, delivery terms, publish, version history |
| `/supplier/sell-orders` | Sell orders, match results to confirm, session results |
| `/supplier/demands`, `/demands/:code` | Published buyer demands, one proposal per demand, negotiation rounds, award confirmation |
| `/supplier/auctions`, `/auctions/new`, `/auctions/:code`, `/auctions/:code/edit` | Auctions on a lot: schedule, end early, choose bids, partial allocation |
| `/supplier/transactions`, `/transactions/:code` | Confirmed trades and the B4–B8 lifecycle |
| `/supplier/messages` | Messages with buyers and the coordinator |
| `/supplier/profile` | Personal profile and notification settings |

## B4–B8 for the supplier

- **Term sheet (B4):** the supplier completes the missing commercial terms and resubmits a new version when the buyer asks for changes. Price, quantity and lot are locked.
- **Contract (B4):** both sides confirm signing; contact details of the partner open once the contract is `ACTIVE`.
- **Transportation (B5–B6):** whichever side the contract names proposes the plan, the other confirms; shipment progress and incidents are recorded by either side. The coordinator's logistics directory is reference only.
- **Acceptance (B7):** the buyer records the result; the supplier agrees or disputes within `discrepancyResponseHours`.
- **Settlement and payment (B8):** both sides confirm the settlement; the buyer records payments and the supplier confirms what arrived.

## Files

```
Supplier/
  model/       types, seed, store (all rules and transitions)
  labels.ts    status labels, tones and small helpers
  ui.tsx       SellingBanner, SellingGate, FormProblem
  *.tsx        pages and SupplierLayout
```
