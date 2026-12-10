// What happens to a Transaction after both sides confirmed it (BRDs 4–8), in one store shared by the
// buyer, supplier and coordinator areas:
//
//   B4 Term sheet → contract    the system drafts the term sheet from the transaction (price and quantity
//                                locked), the supplier completes the other terms, the buyer reviews; an
//                                agreed term sheet becomes a contract both sides confirm (then ACTIVE).
//   B5 Transportation plan      one side proposes who carries the goods, when and how; the other confirms.
//                                Carriers come from the coordinator's directory; Farmora does not book them.
//   B6 Tracking and incidents   the sides record departure, progress and arrival, and report incidents
//                                with evidence; an incident can be escalated to the coordinator.
//   B7 Delivery and acceptance  the buyer records what arrived, checks the contract's criteria and accepts
//                                all, part or none; the supplier agrees or disputes (→ coordinator).
//   B8 Settlement and payment   the system computes the amount from the accepted quantity, the sides agree
//                                adjustments and confirm; payment obligations follow the contract's
//                                instalments; the buyer declares each payment (paid outside Farmora) and
//                                the supplier confirms receipt. All paid → the transaction is completed.
//
// Farmora records each step; it never moves money, books trucks or tracks vehicles (BRD scope).
// One side is the signed-in user (`self`); the other side's answers are simulated by scheduled tasks
// kept in the state, so they survive a reload.
import { createStore } from "./store";
import { RULES } from "./site";

export type Side = "BUYER" | "SUPPLIER";
export type Actor = Side | "COORDINATOR" | "SYSTEM";
export type Mechanism = "BUYER_LED_PROCUREMENT" | "SUPPLIER_LED_AUCTION" | "ORDER_MATCHING";
export type DeliveryMethod = "SUPPLIER_DELIVERS" | "BUYER_PICKS_UP" | "AGREED_CARRIER";

export type TxInfo = {
  code: string;
  mechanism: Mechanism;
  buyer: string;
  supplier: string;
  lotCode: string;
  crop: string;
  variety: string;
  quantity: number;
  price: number;
  deliveryTerms: string;
  createdAt: number;
};

export type Instalment = { label: string; percent: number; dueDays: number };

/** The eight groups of terms a term sheet carries (BRD 4, §8). Price and quantity are locked. */
export type Terms = {
  qualitySpec: string;
  packaging: string;
  deliveryLocation: string;
  deliveryFrom: string;
  deliveryTo: string;
  deliveryMethod: DeliveryMethod;
  transportCostBy: "SUPPLIER" | "BUYER" | "SHARED";
  acceptanceCriteria: string[];
  tolerancePercent: number;
  instalments: Instalment[];
  paymentMethod: string;
  penalties: string;
  disputeResolution: string;
  otherTerms: string;
};

export type TermSheetStatus = "DRAFT" | "SUBMITTED" | "REVISION_REQUESTED" | "AGREED";
export type TermSheet = {
  version: number;
  status: TermSheetStatus;
  terms: Terms;
  requestNote?: string;
  versions: { version: number; at: number; by: Actor; note: string }[];
};

export type ContractStatus = "PENDING_SIGNATURE" | "ACTIVE";
export type Amendment = { id: string; by: Side; description: string; at: number; status: "PROPOSED" | "ACCEPTED" | "REJECTED"; answer?: string };
export type Contract = {
  code: string;
  status: ContractStatus;
  version: number;
  supplierSignedAt?: number;
  buyerSignedAt?: number;
  amendments: Amendment[];
};

export type CarrierSource = "DIRECTORY" | "OWN_VEHICLE" | "BUYER_PICKUP";
export type PlanStatus = "PROPOSED" | "REVISION_REQUESTED" | "CONFIRMED";
export type TransportPlan = {
  status: PlanStatus;
  proposedBy: Side;
  carrierSource: CarrierSource;
  carrierName: string;
  vehicle: string;
  driverContact: string;
  pickupLocation: string;
  pickupAt: number;
  deliveryLocation: string;
  etaAt: number;
  note?: string;
  requestNote?: string;
  version: number;
};

export type ShipmentStatus = "PLANNED" | "DEPARTED" | "ARRIVED";
export type TrackingEvent = { id: string; at: number; by: Actor; kind: "DEPARTED" | "CHECKPOINT" | "DELAY" | "ARRIVED"; note: string };
export type IncidentType = "DELAY" | "DAMAGE" | "VEHICLE_BREAKDOWN" | "WEATHER" | "ROUTE_CHANGE" | "OTHER";
export type Incident = {
  id: string;
  at: number;
  by: Side;
  type: IncidentType;
  severity: "LOW" | "MEDIUM" | "HIGH";
  description: string;
  evidence: string[];
  status: "OPEN" | "ESCALATED" | "RESOLVED";
  resolution?: string;
};

export type DiscrepancyType = "SHORTAGE" | "QUALITY" | "DAMAGE" | "PACKAGING" | "OTHER";
export type Discrepancy = { type: DiscrepancyType; quantity: number; description: string };
export type AcceptanceResult = "ACCEPTED" | "PARTIALLY_ACCEPTED" | "REJECTED";
export type Acceptance = {
  receivedAt: number;
  deliveredQty: number;
  checks: { criterion: string; passed: boolean }[];
  result: AcceptanceResult;
  acceptedQty: number;
  discrepancies: Discrepancy[];
  evidence: string[];
  note?: string;
  status: "RECORDED" | "AGREED" | "DISPUTED" | "RESOLVED";
  supplierNote?: string;
  resolution?: string;
};

export type Adjustment = { id: string; by: Side; kind: "DEDUCTION" | "ADDITION"; amount: number; reason: string; status: "PROPOSED" | "ACCEPTED" | "REJECTED" };
export type Settlement = {
  acceptedQty: number;
  unitPrice: number;
  gross: number;
  adjustments: Adjustment[];
  status: "PENDING_CONFIRMATION" | "CONFIRMED" | "DISPUTED";
  buyerConfirmedAt?: number;
  supplierConfirmedAt?: number;
};
export type Obligation = {
  id: string;
  label: string;
  amount: number;
  dueAt: number;
  status: "PENDING" | "DECLARED" | "PAID";
  declaration?: { amount: number; paidAt: number; reference: string; evidence: string };
  confirmedAt?: number;
};

export type CaseKind = "CONTRACT" | "INCIDENT" | "ACCEPTANCE" | "SETTLEMENT";
export type SupportCase = {
  id: string;
  txCode: string;
  kind: CaseKind;
  ref?: string;
  title: string;
  detail: string;
  openedBy: Side;
  at: number;
  status: "OPEN" | "RESOLVED";
  resolution?: string;
  resolvedAt?: number;
};

export type Fulfilment = {
  tx: TxInfo;
  self: Side;
  termSheet: TermSheet;
  contract?: Contract;
  plan?: TransportPlan;
  shipment: { status: ShipmentStatus; events: TrackingEvent[]; incidents: Incident[] };
  acceptance?: Acceptance;
  settlement?: Settlement;
  obligations: Obligation[];
  history: { at: number; by: Actor; action: string; note?: string }[];
};

type Task = { at: number; code: string; kind: string; arg?: string };
type State = { records: Record<string, Fulfilment>; cases: SupportCase[]; tasks: Task[]; seq: number };

export type Stage = "TERM_SHEET" | "CONTRACT" | "TRANSPORT_PLAN" | "IN_TRANSIT" | "ACCEPTANCE" | "SETTLEMENT" | "PAYMENT" | "COMPLETED";

export const STAGES: { id: Stage; label: string; brd: string }[] = [
  { id: "TERM_SHEET", label: "Term sheet", brd: "B4" },
  { id: "CONTRACT", label: "Contract", brd: "B4" },
  { id: "TRANSPORT_PLAN", label: "Transport plan", brd: "B5" },
  { id: "IN_TRANSIT", label: "Shipment", brd: "B6" },
  { id: "ACCEPTANCE", label: "Acceptance", brd: "B7" },
  { id: "SETTLEMENT", label: "Settlement", brd: "B8" },
  { id: "PAYMENT", label: "Payment", brd: "B8" },
  { id: "COMPLETED", label: "Completed", brd: "" },
];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const REPLY_MS = 4000;

const store = createStore<State>("farmora.fulfilment.v1", () => ({ records: {}, cases: [], tasks: [], seq: 100 }));

export const useFulfilmentState = store.use;
export const getFulfilmentState = store.get;

export function useFulfilment(code: string | undefined) {
  const state = store.use();
  return code ? state.records[code] : undefined;
}

// ── helpers ─────────────────────────────────────────────────────────────────

const other = (side: Side): Side => (side === "BUYER" ? "SUPPLIER" : "BUYER");
const fmt = (value: number) => value.toLocaleString("en-GB");

function nextId(prefix: string) {
  let id = "";
  store.set((state) => {
    id = `${prefix}-${state.seq + 1}`;
    return { ...state, seq: state.seq + 1 };
  });
  return id;
}

function patch(code: string, change: (record: Fulfilment) => Partial<Fulfilment>, by?: Actor, action?: string, note?: string) {
  store.set((state) => {
    const record = state.records[code];
    if (!record) return state;
    const next = { ...record, ...change(record) };
    if (by && action) next.history = [...next.history, { at: Date.now(), by, action, note }];
    return { ...state, records: { ...state.records, [code]: next } };
  });
}

function schedule(code: string, kind: string, delay = REPLY_MS, arg?: string) {
  store.set((state) => ({ ...state, tasks: [...state.tasks, { at: Date.now() + delay, code, kind, arg }] }));
}

/** True when the simulated other party (not the signed-in user) has to act. */
const simulated = (record: Fulfilment, side: Side) => record.self !== side;

export function netAmount(settlement: Settlement) {
  return settlement.adjustments
    .filter((item) => item.status === "ACCEPTED")
    .reduce((sum, item) => sum + (item.kind === "ADDITION" ? item.amount : -item.amount), settlement.gross);
}

export function stageOf(record: Fulfilment): Stage {
  if (record.termSheet.status !== "AGREED") return "TERM_SHEET";
  if (record.contract?.status !== "ACTIVE") return "CONTRACT";
  if (record.plan?.status !== "CONFIRMED") return "TRANSPORT_PLAN";
  if (record.shipment.status !== "ARRIVED" || !record.acceptance) return record.shipment.status === "ARRIVED" ? "ACCEPTANCE" : "IN_TRANSIT";
  if (record.acceptance.status === "RECORDED" || record.acceptance.status === "DISPUTED") return "ACCEPTANCE";
  if (record.settlement?.status !== "CONFIRMED") return "SETTLEMENT";
  if (record.obligations.some((item) => item.status !== "PAID")) return "PAYMENT";
  return "COMPLETED";
}

/** The BRD 3 transaction status this lifecycle implies. */
export function transactionStatus(record: Fulfilment): "PENDING_TERM_SHEET" | "PENDING_CONTRACT" | "ACTIVE" | "COMPLETED" {
  const stage = stageOf(record);
  if (stage === "TERM_SHEET") return "PENDING_TERM_SHEET";
  if (stage === "CONTRACT") return "PENDING_CONTRACT";
  return stage === "COMPLETED" ? "COMPLETED" : "ACTIVE";
}

export const isOverdue = (item: Obligation, now = Date.now()) => item.status === "PENDING" && now > item.dueAt;

/** Who has to act next, in plain words, for lists and the home page. */
export function nextStep(record: Fulfilment): { who: Side | "COORDINATOR" | null; text: string } {
  const ts = record.termSheet;
  if (ts.status === "DRAFT" || ts.status === "REVISION_REQUESTED") return { who: "SUPPLIER", text: ts.status === "DRAFT" ? "Supplier completes the term sheet" : "Supplier revises the term sheet" };
  if (ts.status === "SUBMITTED") return { who: "BUYER", text: "Buyer reviews the term sheet" };
  const c = record.contract;
  if (c && c.status !== "ACTIVE") {
    if (!c.supplierSignedAt && !c.buyerSignedAt) return { who: null, text: "Both sides confirm the contract" };
    return { who: c.supplierSignedAt ? "BUYER" : "SUPPLIER", text: `${c.supplierSignedAt ? "Buyer" : "Supplier"} confirms the contract` };
  }
  const pending = c?.amendments.find((item) => item.status === "PROPOSED");
  if (pending) return { who: other(pending.by), text: "Answer the contract amendment" };
  const plan = record.plan;
  if (!plan) return { who: null, text: "Agree the transportation plan" };
  if (plan.status !== "CONFIRMED") return { who: plan.status === "PROPOSED" ? other(plan.proposedBy) : plan.proposedBy, text: plan.status === "PROPOSED" ? "Confirm the transportation plan" : "Revise the transportation plan" };
  if (record.shipment.status === "PLANNED") return { who: "SUPPLIER", text: "Record the departure" };
  if (record.shipment.status === "DEPARTED") return { who: null, text: "On the way" };
  const a = record.acceptance;
  if (!a) return { who: "BUYER", text: "Buyer records delivery and acceptance" };
  if (a.status === "RECORDED") return { who: "SUPPLIER", text: "Supplier answers the acceptance result" };
  if (a.status === "DISPUTED") return { who: "COORDINATOR", text: "Coordinator resolves the acceptance dispute" };
  const s = record.settlement;
  if (s && s.status === "DISPUTED") return { who: "COORDINATOR", text: "Coordinator resolves the settlement dispute" };
  if (s && s.status !== "CONFIRMED") {
    if (s.adjustments.some((item) => item.status === "PROPOSED")) return { who: null, text: "Answer the proposed adjustment" };
    if (!s.buyerConfirmedAt && !s.supplierConfirmedAt) return { who: null, text: "Both sides confirm the settlement" };
    return { who: s.buyerConfirmedAt ? "SUPPLIER" : "BUYER", text: `${s.buyerConfirmedAt ? "Supplier" : "Buyer"} confirms the settlement` };
  }
  const due = record.obligations.find((item) => item.status !== "PAID");
  if (due) return due.status === "PENDING" ? { who: "BUYER", text: `Buyer pays “${due.label}” and declares it` } : { who: "SUPPLIER", text: `Supplier confirms receipt of “${due.label}”` };
  return { who: null, text: "Completed" };
}

// ── B4 term sheet and contract ─────────────────────────────────────────────

const DEFAULT_CRITERIA = ["Quantity matches the delivery note", "Grade and size as agreed", "No mould, rot or crushed fruit beyond the tolerance", "Packaging intact and labelled with the lot code"];

function draftTerms(tx: TxInfo): Terms {
  const days = (offset: number) => new Date(tx.createdAt + offset * DAY).toISOString().slice(0, 10);
  return {
    qualitySpec: `${tx.crop}, ${tx.variety}, as described on supply lot ${tx.lotCode}`,
    packaging: "",
    deliveryLocation: tx.deliveryTerms,
    deliveryFrom: days(2),
    deliveryTo: days(4),
    deliveryMethod: "AGREED_CARRIER",
    transportCostBy: "SUPPLIER",
    acceptanceCriteria: DEFAULT_CRITERIA,
    tolerancePercent: RULES.quantityTolerancePercent,
    instalments: [
      { label: "Payment on acceptance", percent: 100, dueDays: 7 },
    ],
    paymentMethod: "Bank transfer",
    penalties: "",
    disputeResolution: "Negotiation first, with a Farmora coordinator's help; then the competent court.",
    otherTerms: "",
  };
}

export function validateTerms(terms: Terms): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!terms.qualitySpec.trim()) errors.qualitySpec = "Describe the quality.";
  if (!terms.packaging.trim()) errors.packaging = "Describe the packaging.";
  if (!terms.deliveryLocation.trim()) errors.deliveryLocation = "Enter where the goods are delivered.";
  if (!terms.deliveryFrom || !terms.deliveryTo || terms.deliveryTo < terms.deliveryFrom) errors.delivery = "Give a delivery window; the end is on or after the start.";
  if (terms.acceptanceCriteria.filter((item) => item.trim()).length === 0) errors.acceptanceCriteria = "List at least one acceptance criterion.";
  if (!(terms.tolerancePercent >= 0 && terms.tolerancePercent <= 20)) errors.tolerancePercent = "Between 0 and 20 %.";
  const total = terms.instalments.reduce((sum, item) => sum + (item.percent || 0), 0);
  if (terms.instalments.length === 0 || total !== 100) errors.instalments = `Instalments add up to ${total} %; they must add up to 100 %.`;
  if (terms.instalments.some((item) => !item.label.trim() || !(item.percent > 0) || item.dueDays < 0)) errors.instalments = errors.instalments ?? "Each instalment needs a name, a share above 0 and a due day.";
  if (!terms.paymentMethod.trim()) errors.paymentMethod = "Say how the buyer pays.";
  if (!terms.disputeResolution.trim()) errors.disputeResolution = "Say how disputes are settled.";
  return errors;
}

/** Called when a transaction is created or first opened: the system drafts the term sheet (FR-B4-01). */
export type Preset = "CONTRACT" | "IN_TRANSIT" | "COMPLETED";

/** Seeded transactions start at the stage their status says. */
export function presetFor(status: string): Preset | undefined {
  return status === "COMPLETED" ? "COMPLETED" : status === "ACTIVE" ? "IN_TRANSIT" : status === "PENDING_CONTRACT" ? "CONTRACT" : undefined;
}

export function ensureFulfilment(tx: TxInfo, self: Side, preset?: Preset) {
  if (store.get().records[tx.code]) return;
  const record: Fulfilment = {
    tx,
    self,
    termSheet: { version: 1, status: "DRAFT", terms: draftTerms(tx), versions: [{ version: 1, at: tx.createdAt, by: "SYSTEM", note: "Drafted from the transaction: quantity and price locked" }] },
    shipment: { status: "PLANNED", events: [], incidents: [] },
    obligations: [],
    history: [{ at: tx.createdAt, by: "SYSTEM", action: "Term sheet drafted", note: `${fmt(tx.quantity)} kg at ${fmt(tx.price)} ₫/kg, locked` }],
  };
  store.set((state) => ({ ...state, records: { ...state.records, [tx.code]: preset ? advanced(record, preset) : record } }));
  if (!preset && simulated(record, "SUPPLIER")) schedule(tx.code, "SUPPLIER_SUBMITS_TERMS");
  if (preset === "IN_TRANSIT" && self === "SUPPLIER") schedule(tx.code, "ARRIVE", 30000);
  if (preset === "CONTRACT" && self === "SUPPLIER") schedule(tx.code, "SIGN", REPLY_MS * 2, "BUYER");
}

/** Seeded transactions that are already further along (demo data). */
function advanced(record: Fulfilment, preset: Preset): Fulfilment {
  const t = record.tx.createdAt;
  const terms = { ...record.termSheet.terms, packaging: "Plastic crates, 20 kg each, lined", penalties: "0.1 % of the value per day of late delivery" };
  const total = record.tx.quantity * record.tx.price;
  if (preset === "CONTRACT") {
    return {
      ...record,
      termSheet: { ...record.termSheet, version: 2, status: "AGREED", terms, versions: [...record.termSheet.versions, { version: 2, at: t + 2 * HOUR, by: "SUPPLIER", note: "Completed the terms" }, { version: 2, at: t + 4 * HOUR, by: "BUYER", note: "Agreed" }] },
      contract: { code: `CT-${record.tx.code.slice(3)}`, status: "PENDING_SIGNATURE", version: 1, supplierSignedAt: t + 5 * HOUR, amendments: [] },
      history: [...record.history, { at: t + 4 * HOUR, by: "BUYER", action: "Term sheet v2 agreed; contract drafted" }, { at: t + 5 * HOUR, by: "SUPPLIER", action: "Confirmed the contract" }],
    };
  }
  const out: Fulfilment = {
    ...record,
    termSheet: { ...record.termSheet, version: 2, status: "AGREED", terms, versions: [...record.termSheet.versions, { version: 2, at: t + 2 * HOUR, by: "SUPPLIER", note: "Completed the terms" }] },
    contract: { code: `CT-${record.tx.code.slice(3)}`, status: "ACTIVE", version: 1, supplierSignedAt: t + 5 * HOUR, buyerSignedAt: t + 6 * HOUR, amendments: [] },
    plan: { status: "CONFIRMED", proposedBy: "SUPPLIER", carrierSource: "DIRECTORY", carrierName: "Delta Cold Chain", vehicle: "Refrigerated truck 51C-482.19", driverContact: "Tran Van Hung · 0908 551 220", pickupLocation: "Supplier packhouse", pickupAt: t + 20 * HOUR, deliveryLocation: terms.deliveryLocation, etaAt: t + 30 * HOUR, version: 1 },
    shipment: { status: "DEPARTED", events: [{ id: "EV-1", at: t + 20 * HOUR, by: "SUPPLIER", kind: "DEPARTED", note: "Loaded and left the packhouse" }, { id: "EV-2", at: t + 24 * HOUR, by: "SUPPLIER", kind: "CHECKPOINT", note: "Passed Dau Giay toll station" }], incidents: [] },
    history: [...record.history, { at: t + 6 * HOUR, by: "SYSTEM", action: "Contract active" }, { at: t + 12 * HOUR, by: "BUYER", action: "Transportation plan confirmed" }, { at: t + 20 * HOUR, by: "SUPPLIER", action: "Departed" }],
  };
  if (preset === "IN_TRANSIT") return out;
  return {
    ...out,
    shipment: { ...out.shipment, status: "ARRIVED", events: [...out.shipment.events, { id: "EV-3", at: t + 30 * HOUR, by: "BUYER", kind: "ARRIVED", note: "Arrived at the receiving dock" }] },
    acceptance: { receivedAt: t + 31 * HOUR, deliveredQty: record.tx.quantity, checks: terms.acceptanceCriteria.map((criterion) => ({ criterion, passed: true })), result: "ACCEPTED", acceptedQty: record.tx.quantity, discrepancies: [], evidence: ["delivery-note.pdf"], status: "AGREED" },
    settlement: { acceptedQty: record.tx.quantity, unitPrice: record.tx.price, gross: total, adjustments: [], status: "CONFIRMED", buyerConfirmedAt: t + 2 * DAY, supplierConfirmedAt: t + 2 * DAY },
    obligations: [{ id: "PO-1", label: "Payment on acceptance", amount: total, dueAt: t + 9 * DAY, status: "PAID", declaration: { amount: total, paidAt: t + 4 * DAY, reference: "UNC 004512", evidence: "unc-004512.pdf" }, confirmedAt: t + 4 * DAY + 3 * HOUR }],
  };
}

export function saveTerms(code: string, terms: Terms, by: Side) {
  const record = store.get().records[code];
  if (!record || record.termSheet.status === "AGREED" || record.termSheet.status === "SUBMITTED") return "The term sheet cannot be edited now.";
  patch(code, (r) => ({ termSheet: { ...r.termSheet, terms } }), by, "Term sheet draft saved");
  return null;
}

/** The supplier completes the supplementary terms and sends them to the buyer (FR-B4-05). */
export function submitTerms(code: string, terms: Terms): Record<string, string> | null {
  const record = store.get().records[code];
  if (!record || !["DRAFT", "REVISION_REQUESTED"].includes(record.termSheet.status)) return { form: "The term sheet is not waiting for the supplier." };
  const errors = validateTerms(terms);
  if (Object.keys(errors).length) return errors;
  const version = record.termSheet.version + 1;
  patch(code, (r) => ({ termSheet: { ...r.termSheet, terms, version, status: "SUBMITTED", requestNote: undefined, versions: [...r.termSheet.versions, { version, at: Date.now(), by: "SUPPLIER", note: r.termSheet.status === "DRAFT" ? "Completed and sent for review" : "Revised and sent again" }] } }), "SUPPLIER", `Term sheet v${version} sent to the buyer`);
  if (simulated(record, "BUYER")) schedule(code, "BUYER_AGREES_TERMS");
  return null;
}

export function requestTermsRevision(code: string, note: string, by: Side = "BUYER") {
  const record = store.get().records[code];
  if (!record || record.termSheet.status !== "SUBMITTED") return "The term sheet is not waiting for review.";
  if (!note.trim()) return "Say what should change.";
  patch(code, (r) => ({ termSheet: { ...r.termSheet, status: "REVISION_REQUESTED", requestNote: note.trim(), versions: [...r.termSheet.versions, { version: r.termSheet.version, at: Date.now(), by, note: `Changes requested: ${note.trim()}` }] } }), by, "Asked for changes to the term sheet", note.trim());
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_REVISES_TERMS");
  return null;
}

/** The buyer agrees; the system turns the term sheet into a contract draft (FR-B4-12). */
export function agreeTerms(code: string, by: Side = "BUYER") {
  const record = store.get().records[code];
  if (!record || record.termSheet.status !== "SUBMITTED") return "The term sheet is not waiting for review.";
  patch(code, (r) => ({
    termSheet: { ...r.termSheet, status: "AGREED", versions: [...r.termSheet.versions, { version: r.termSheet.version, at: Date.now(), by, note: "Agreed" }] },
    contract: { code: `CT-${r.tx.code.replace(/^TX-/, "")}`, status: "PENDING_SIGNATURE", version: 1, amendments: [] },
  }), by, `Term sheet v${record.termSheet.version} agreed; contract drafted`);
  if (simulated(record, "SUPPLIER")) schedule(code, "SIGN", REPLY_MS, "SUPPLIER");
  if (simulated(record, "BUYER")) schedule(code, "SIGN", REPLY_MS * 2, "BUYER");
  return null;
}

/** Each side confirms the contract; when both have, it is ACTIVE (FR-B4-16). */
export function signContract(code: string, side: Side) {
  const record = store.get().records[code];
  const contract = record?.contract;
  if (!contract || contract.status !== "PENDING_SIGNATURE") return "The contract is not waiting for confirmation.";
  if ((side === "SUPPLIER" ? contract.supplierSignedAt : contract.buyerSignedAt)) return "You already confirmed it.";
  const next: Contract = { ...contract, [side === "SUPPLIER" ? "supplierSignedAt" : "buyerSignedAt"]: Date.now() };
  const active = !!next.supplierSignedAt && !!next.buyerSignedAt;
  patch(code, () => ({ contract: { ...next, status: active ? "ACTIVE" : "PENDING_SIGNATURE" } }), side, active ? "Confirmed the contract; contract ACTIVE" : "Confirmed the contract");
  if (active && simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_PROPOSES_PLAN");
  return null;
}

export function proposeAmendment(code: string, by: Side, description: string) {
  const record = store.get().records[code];
  if (record?.contract?.status !== "ACTIVE") return "Amendments are made to an active contract.";
  if (!description.trim()) return "Describe the change.";
  if (record.contract.amendments.some((item) => item.status === "PROPOSED")) return "Another amendment waits for an answer.";
  const id = nextId("AM");
  patch(code, (r) => ({ contract: { ...r.contract!, amendments: [...r.contract!.amendments, { id, by, description: description.trim(), at: Date.now(), status: "PROPOSED" }] } }), by, "Proposed a contract amendment", description.trim());
  if (simulated(record, other(by))) schedule(code, "ACCEPT_AMENDMENT", REPLY_MS, id);
  return null;
}

export function answerAmendment(code: string, id: string, by: Side, accept: boolean, answer?: string) {
  const record = store.get().records[code];
  const amendment = record?.contract?.amendments.find((item) => item.id === id);
  if (!amendment || amendment.status !== "PROPOSED" || amendment.by === by) return "This amendment is not waiting for you.";
  if (!accept && !answer?.trim()) return "Give a reason.";
  patch(code, (r) => ({ contract: { ...r.contract!, version: accept ? r.contract!.version + 1 : r.contract!.version, amendments: r.contract!.amendments.map((item) => (item.id === id ? { ...item, status: accept ? "ACCEPTED" : "REJECTED", answer } : item)) } }), by, accept ? "Accepted the amendment" : "Rejected the amendment", answer);
  return null;
}

// ── B5 transportation plan ─────────────────────────────────────────────────

export type PlanDraft = Omit<TransportPlan, "status" | "proposedBy" | "requestNote" | "version">;

export function validatePlan(draft: PlanDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.carrierName.trim()) errors.carrierName = draft.carrierSource === "DIRECTORY" ? "Choose a carrier from the directory." : "Name who carries the goods.";
  if (!draft.vehicle.trim()) errors.vehicle = "Describe the vehicle (type and plate if known).";
  if (!draft.driverContact.trim()) errors.driverContact = "Give a contact for the day.";
  if (!draft.pickupLocation.trim()) errors.pickupLocation = "Enter the pickup location.";
  if (!draft.deliveryLocation.trim()) errors.deliveryLocation = "Enter the delivery location.";
  if (!(draft.pickupAt > 0) || !(draft.etaAt > draft.pickupAt)) errors.etaAt = "The expected arrival is after the pickup.";
  return errors;
}

export function proposePlan(code: string, by: Side, draft: PlanDraft): Record<string, string> | null {
  const record = store.get().records[code];
  if (record?.contract?.status !== "ACTIVE") return { form: "Plan the transport once the contract is active." };
  if (record.plan?.status === "CONFIRMED") return { form: "The plan is already confirmed." };
  const errors = validatePlan(draft);
  if (Object.keys(errors).length) return errors;
  const version = (record.plan?.version ?? 0) + 1;
  patch(code, () => ({ plan: { ...draft, status: "PROPOSED", proposedBy: by, version } }), by, `Proposed transportation plan v${version}`, `${draft.carrierName} · ${draft.vehicle}`);
  if (simulated(record, other(by))) schedule(code, "CONFIRM_PLAN", REPLY_MS, other(by));
  return null;
}

export function answerPlan(code: string, by: Side, confirm: boolean, note?: string) {
  const record = store.get().records[code];
  const plan = record?.plan;
  if (!plan || plan.status !== "PROPOSED" || plan.proposedBy === by) return "The plan is not waiting for you.";
  if (!confirm && !note?.trim()) return "Say what should change.";
  patch(code, (r) => ({ plan: { ...r.plan!, status: confirm ? "CONFIRMED" : "REVISION_REQUESTED", requestNote: confirm ? undefined : note!.trim() } }), by, confirm ? "Confirmed the transportation plan" : "Asked for changes to the plan", note);
  if (confirm && simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_DEPARTS", 6000);
  if (!confirm && simulated(record, plan.proposedBy)) schedule(code, "REVISE_PLAN", REPLY_MS, plan.proposedBy);
  return null;
}

// ── B6 tracking and incidents ──────────────────────────────────────────────

export function recordEvent(code: string, by: Side, kind: TrackingEvent["kind"], note: string) {
  const record = store.get().records[code];
  if (record?.plan?.status !== "CONFIRMED") return "Tracking starts once the transportation plan is confirmed.";
  const status = record.shipment.status;
  if (kind === "DEPARTED" && status !== "PLANNED") return "The departure is already recorded.";
  if (kind !== "DEPARTED" && status === "PLANNED") return "Record the departure first.";
  if (status === "ARRIVED") return "The shipment has arrived.";
  if (kind !== "DEPARTED" && kind !== "ARRIVED" && !note.trim()) return "Add a short note.";
  const id = nextId("EV");
  const next: ShipmentStatus = kind === "DEPARTED" ? "DEPARTED" : kind === "ARRIVED" ? "ARRIVED" : status;
  const label = { DEPARTED: "Departed", CHECKPOINT: "Progress update", DELAY: "Delay reported", ARRIVED: "Arrived" }[kind];
  patch(code, (r) => ({ shipment: { ...r.shipment, status: next, events: [...r.shipment.events, { id, at: Date.now(), by, kind, note: note.trim() || label }] } }), by, label, note.trim() || undefined);
  if (kind === "DEPARTED" && simulated(record, "SUPPLIER")) schedule(code, "ARRIVE", 15000);
  if (kind === "DEPARTED" && simulated(record, "BUYER")) schedule(code, "ARRIVE", 15000);
  if (kind === "ARRIVED" && simulated(record, "BUYER")) schedule(code, "BUYER_ACCEPTS", 5000);
  return null;
}

export function reportIncident(code: string, by: Side, input: Pick<Incident, "type" | "severity" | "description" | "evidence">) {
  const record = store.get().records[code];
  if (!record?.plan || record.plan.status !== "CONFIRMED") return "Incidents are reported once transport is planned.";
  if (!input.description.trim()) return "Describe what happened.";
  const id = nextId("IN");
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: [...r.shipment.incidents, { ...input, description: input.description.trim(), id, at: Date.now(), by, status: "OPEN" }] } }), by, `Reported an incident (${INCIDENT_LABEL[input.type].toLowerCase()})`, input.description.trim());
  return null;
}

export function resolveIncident(code: string, id: string, by: Side, resolution: string) {
  if (!resolution.trim()) return "Say how it was handled.";
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((item) => (item.id === id ? { ...item, status: "RESOLVED", resolution: resolution.trim() } : item)) } }), by, "Incident resolved", resolution.trim());
  return null;
}

/** Asks the coordinator to step in (B6 exception handling). */
export function escalateIncident(code: string, id: string, by: Side) {
  const record = store.get().records[code];
  const incident = record?.shipment.incidents.find((item) => item.id === id);
  if (!incident || incident.status !== "OPEN") return "Only an open incident can be escalated.";
  patch(code, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((item) => (item.id === id ? { ...item, status: "ESCALATED" } : item)) } }), by, "Escalated an incident to the coordinator");
  openCase(code, "INCIDENT", id, `Incident: ${INCIDENT_LABEL[incident.type]}`, incident.description, by);
  return null;
}

// ── B7 delivery and acceptance ─────────────────────────────────────────────

export type AcceptanceDraft = Pick<Acceptance, "deliveredQty" | "checks" | "result" | "acceptedQty" | "discrepancies" | "evidence" | "note">;

export function validateAcceptance(record: Fulfilment, draft: AcceptanceDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!(draft.deliveredQty >= 0) || draft.deliveredQty > record.tx.quantity * 1.2) errors.deliveredQty = "Enter the quantity that arrived.";
  if (!(draft.acceptedQty >= 0) || draft.acceptedQty > draft.deliveredQty) errors.acceptedQty = "The accepted quantity is at most what arrived.";
  if (draft.result === "ACCEPTED" && draft.acceptedQty !== draft.deliveredQty) errors.result = "Accepting everything means accepted = delivered.";
  if (draft.result === "REJECTED" && draft.acceptedQty !== 0) errors.result = "Rejecting means accepting 0 kg.";
  if (draft.result === "PARTIALLY_ACCEPTED" && !(draft.acceptedQty > 0 && draft.acceptedQty < draft.deliveredQty)) errors.result = "A partial acceptance is between 0 and what arrived.";
  if (draft.checks.some((item) => !item.passed) && draft.result === "ACCEPTED") errors.result = "A criterion failed; accept part, reject, or tick it as met.";
  const tolerance = (record.termSheet.terms.tolerancePercent / 100) * record.tx.quantity;
  const shortfall = record.tx.quantity - draft.acceptedQty;
  if (shortfall > tolerance && draft.discrepancies.length === 0) errors.discrepancies = `The accepted quantity is ${fmt(shortfall)} kg short, more than the ${record.termSheet.terms.tolerancePercent} % tolerance: record the discrepancy.`;
  if (draft.discrepancies.some((item) => !item.description.trim())) errors.discrepancies = "Describe each discrepancy.";
  if (draft.discrepancies.length > 0 && draft.evidence.length === 0) errors.evidence = "Attach evidence for the discrepancies (photos, delivery note).";
  return errors;
}

export function recordAcceptance(code: string, draft: AcceptanceDraft): Record<string, string> | null {
  const record = store.get().records[code];
  if (!record || record.shipment.status !== "ARRIVED") return { form: "Record acceptance once the shipment has arrived." };
  if (record.acceptance) return { form: "Acceptance is already recorded." };
  const errors = validateAcceptance(record, draft);
  if (Object.keys(errors).length) return errors;
  patch(code, () => ({ acceptance: { ...draft, receivedAt: Date.now(), status: "RECORDED" } }), "BUYER", `Recorded acceptance: ${ACCEPTANCE_LABEL[draft.result].toLowerCase()}`, `${fmt(draft.acceptedQty)} of ${fmt(draft.deliveredQty)} kg accepted`);
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_AGREES_ACCEPTANCE");
  return null;
}

export function answerAcceptance(code: string, agree: boolean, note?: string) {
  const record = store.get().records[code];
  if (record?.acceptance?.status !== "RECORDED") return "The acceptance result is not waiting for you.";
  if (!agree && !note?.trim()) return "Explain why you dispute it.";
  patch(code, (r) => ({ acceptance: { ...r.acceptance!, status: agree ? "AGREED" : "DISPUTED", supplierNote: note?.trim() || undefined } }), "SUPPLIER", agree ? "Agreed with the acceptance result" : "Disputed the acceptance result", note);
  if (agree) startSettlement(code);
  else openCase(code, "ACCEPTANCE", undefined, "Acceptance disputed", note!.trim(), "SUPPLIER");
  return null;
}

// ── B8 settlement and payment ──────────────────────────────────────────────

function startSettlement(code: string) {
  const record = store.get().records[code];
  if (!record?.acceptance || record.settlement) return;
  const acceptedQty = record.acceptance.acceptedQty;
  patch(code, () => ({ settlement: { acceptedQty, unitPrice: record.tx.price, gross: acceptedQty * record.tx.price, adjustments: [], status: "PENDING_CONFIRMATION" } }), "SYSTEM", "Settlement drafted", `${fmt(acceptedQty)} kg × ${fmt(record.tx.price)} ₫/kg`);
}

export function proposeAdjustment(code: string, by: Side, input: Pick<Adjustment, "kind" | "amount" | "reason">) {
  const record = store.get().records[code];
  const settlement = record?.settlement;
  if (!settlement || settlement.status !== "PENDING_CONFIRMATION") return "Adjustments are proposed before the settlement is confirmed.";
  if (!(input.amount > 0)) return "Enter an amount above 0.";
  if (!input.reason.trim()) return "Give the reason.";
  const id = nextId("AD");
  patch(code, (r) => ({ settlement: { ...r.settlement!, buyerConfirmedAt: undefined, supplierConfirmedAt: undefined, adjustments: [...r.settlement!.adjustments, { ...input, reason: input.reason.trim(), id, by, status: "PROPOSED" }] } }), by, `Proposed ${input.kind === "DEDUCTION" ? "a deduction" : "an addition"} of ${fmt(input.amount)} ₫`, input.reason.trim());
  if (simulated(record, other(by))) schedule(code, "ACCEPT_ADJUSTMENT", REPLY_MS, id);
  return null;
}

export function answerAdjustment(code: string, id: string, by: Side, accept: boolean) {
  const record = store.get().records[code];
  const item = record?.settlement?.adjustments.find((entry) => entry.id === id);
  if (!item || item.status !== "PROPOSED" || item.by === by) return "This adjustment is not waiting for you.";
  patch(code, (r) => ({ settlement: { ...r.settlement!, adjustments: r.settlement!.adjustments.map((entry) => (entry.id === id ? { ...entry, status: accept ? "ACCEPTED" : "REJECTED" } : entry)) } }), by, accept ? "Accepted the adjustment" : "Rejected the adjustment");
  return null;
}

/** Both sides confirm the amount; the payment obligations are then created from the instalments. */
export function confirmSettlement(code: string, side: Side) {
  const record = store.get().records[code];
  const settlement = record?.settlement;
  if (!settlement || settlement.status !== "PENDING_CONFIRMATION") return "The settlement is not waiting for confirmation.";
  if (settlement.adjustments.some((item) => item.status === "PROPOSED")) return "Answer the proposed adjustments first.";
  if (side === "BUYER" ? settlement.buyerConfirmedAt : settlement.supplierConfirmedAt) return "You already confirmed it.";
  const next = { ...settlement, [side === "BUYER" ? "buyerConfirmedAt" : "supplierConfirmedAt"]: Date.now() };
  const done = !!next.buyerConfirmedAt && !!next.supplierConfirmedAt;
  const net = netAmount(next);
  let obligations: Obligation[] = record.obligations;
  if (done) {
    const instalments = record.termSheet.terms.instalments;
    let left = net;
    obligations = instalments.map((item, index) => {
      const amount = index === instalments.length - 1 ? left : Math.round((net * item.percent) / 100);
      left -= amount;
      return { id: `PO-${index + 1}`, label: item.label, amount, dueAt: Date.now() + item.dueDays * DAY, status: "PENDING" };
    });
  }
  patch(code, () => ({ settlement: { ...next, status: done ? "CONFIRMED" : "PENDING_CONFIRMATION" }, obligations }), side, done ? `Confirmed the settlement; ${obligations.length} payment obligation${obligations.length === 1 ? "" : "s"} created` : "Confirmed the settlement", done ? `${fmt(net)} ₫` : undefined);
  if (!done && simulated(record, other(side))) schedule(code, "CONFIRM_SETTLEMENT", REPLY_MS, other(side));
  if (done && simulated(record, "BUYER")) schedule(code, "BUYER_PAYS", 6000);
  return null;
}

export function disputeSettlement(code: string, side: Side, reason: string) {
  const record = store.get().records[code];
  if (record?.settlement?.status !== "PENDING_CONFIRMATION") return "Only an unconfirmed settlement can be disputed.";
  if (!reason.trim()) return "Explain what is wrong.";
  patch(code, (r) => ({ settlement: { ...r.settlement!, status: "DISPUTED" } }), side, "Disputed the settlement", reason.trim());
  openCase(code, "SETTLEMENT", undefined, "Settlement disputed", reason.trim(), side);
  return null;
}

/** The buyer paid outside Farmora and declares it with the bank reference (FR-B8-15). */
export function declarePayment(code: string, id: string, input: { amount: number; paidAt: number; reference: string; evidence: string }) {
  const record = store.get().records[code];
  const item = record?.obligations.find((entry) => entry.id === id);
  if (!item || item.status !== "PENDING") return "This payment is not waiting to be declared.";
  if (!(input.amount > 0)) return "Enter the amount paid.";
  if (input.amount !== item.amount) return `Declare the full instalment, ${fmt(item.amount)} ₫.`;
  if (!input.reference.trim()) return "Enter the bank reference.";
  if (!input.evidence.trim()) return "Attach the transfer slip.";
  patch(code, (r) => ({ obligations: r.obligations.map((entry) => (entry.id === id ? { ...entry, status: "DECLARED", declaration: { ...input, reference: input.reference.trim() } } : entry)) }), "BUYER", `Declared payment of ${fmt(input.amount)} ₫`, input.reference.trim());
  if (simulated(record, "SUPPLIER")) schedule(code, "SUPPLIER_CONFIRMS_PAYMENT", REPLY_MS, id);
  return null;
}

export function confirmPayment(code: string, id: string, received: boolean, note?: string) {
  const record = store.get().records[code];
  const item = record?.obligations.find((entry) => entry.id === id);
  if (!item || item.status !== "DECLARED") return "No declared payment waits for confirmation.";
  if (!received && !note?.trim()) return "Say what does not match.";
  patch(code, (r) => ({ obligations: r.obligations.map((entry) => (entry.id === id ? (received ? { ...entry, status: "PAID", confirmedAt: Date.now() } : { ...entry, status: "PENDING", declaration: undefined }) : entry)) }), "SUPPLIER", received ? `Confirmed receipt of ${fmt(item.amount)} ₫` : "Did not find the payment", note);
  const after = store.get().records[code];
  if (after && stageOf(after) === "COMPLETED") patch(code, () => ({}), "SYSTEM", "Transaction completed");
  if (!received && simulated(record, "BUYER")) schedule(code, "BUYER_PAYS", 6000);
  return null;
}

// ── Coordinator cases ──────────────────────────────────────────────────────

function openCase(code: string, kind: CaseKind, ref: string | undefined, title: string, detail: string, by: Side) {
  const id = nextId("CS");
  store.set((state) => ({ ...state, cases: [{ id, txCode: code, kind, ref, title, detail, openedBy: by, at: Date.now(), status: "OPEN" }, ...state.cases] }));
}

export function raiseContractIssue(code: string, by: Side, detail: string) {
  if (!detail.trim()) return "Describe the problem.";
  openCase(code, "CONTRACT", undefined, "Contract issue", detail.trim(), by);
  patch(code, () => ({}), by, "Asked the coordinator for help with the contract", detail.trim());
  return null;
}

/** The coordinator closes a case; for acceptance it sets the final accepted quantity. */
export function resolveCase(id: string, resolution: string, input: { acceptedQty?: number } = {}) {
  const item = store.get().cases.find((entry) => entry.id === id);
  if (!item || item.status !== "OPEN") return "This case is closed.";
  if (!resolution.trim()) return "Write the outcome; both sides see it.";
  const record = store.get().records[item.txCode];
  if (item.kind === "ACCEPTANCE" && record?.acceptance) {
    const qty = input.acceptedQty ?? record.acceptance.acceptedQty;
    if (!(qty >= 0 && qty <= record.acceptance.deliveredQty)) return `The accepted quantity is between 0 and ${fmt(record.acceptance.deliveredQty)} kg.`;
    patch(item.txCode, (r) => ({ acceptance: { ...r.acceptance!, acceptedQty: qty, status: "RESOLVED", resolution: resolution.trim() } }), "COORDINATOR", "Resolved the acceptance dispute", `${fmt(qty)} kg accepted · ${resolution.trim()}`);
    startSettlement(item.txCode);
  }
  if (item.kind === "SETTLEMENT" && record?.settlement) patch(item.txCode, (r) => ({ settlement: { ...r.settlement!, status: "PENDING_CONFIRMATION", buyerConfirmedAt: undefined, supplierConfirmedAt: undefined } }), "COORDINATOR", "Resolved the settlement dispute", resolution.trim());
  if (item.kind === "INCIDENT" && item.ref) patch(item.txCode, (r) => ({ shipment: { ...r.shipment, incidents: r.shipment.incidents.map((entry) => (entry.id === item.ref ? { ...entry, status: "RESOLVED", resolution: resolution.trim() } : entry)) } }), "COORDINATOR", "Resolved an escalated incident", resolution.trim());
  if (item.kind === "CONTRACT") patch(item.txCode, () => ({}), "COORDINATOR", "Answered the contract issue", resolution.trim());
  store.set((state) => ({ ...state, cases: state.cases.map((entry) => (entry.id === id ? { ...entry, status: "RESOLVED", resolution: resolution.trim(), resolvedAt: Date.now() } : entry)) }));
  return null;
}

// ── Simulated other side ───────────────────────────────────────────────────

function run(task: Task) {
  const record = store.get().records[task.code];
  if (!record) return;
  const tx = record.tx;
  switch (task.kind) {
    case "SUPPLIER_SUBMITS_TERMS":
    case "SUPPLIER_REVISES_TERMS": {
      const terms = { ...record.termSheet.terms, packaging: record.termSheet.terms.packaging || "Plastic crates, 20 kg each, lined", penalties: record.termSheet.terms.penalties || "0.1 % of the value per day of late delivery" };
      submitTerms(task.code, terms);
      break;
    }
    case "BUYER_AGREES_TERMS":
      agreeTerms(task.code, "BUYER");
      break;
    case "SIGN":
      signContract(task.code, task.arg as Side);
      break;
    case "ACCEPT_AMENDMENT":
      answerAmendment(task.code, task.arg!, other(record.self), true, "Agreed");
      break;
    case "SUPPLIER_PROPOSES_PLAN":
    case "REVISE_PLAN": {
      const side = (task.arg as Side) ?? "SUPPLIER";
      if (record.plan?.status === "CONFIRMED" || (record.plan?.status === "PROPOSED" && task.kind === "SUPPLIER_PROPOSES_PLAN")) break;
      const pickupAt = Date.now() + DAY;
      proposePlan(task.code, side, {
        carrierSource: "DIRECTORY",
        carrierName: "Delta Cold Chain",
        vehicle: "Refrigerated truck 51C-482.19",
        driverContact: "Tran Van Hung · 0908 551 220",
        pickupLocation: `${tx.supplier} packhouse`,
        pickupAt,
        deliveryLocation: record.termSheet.terms.deliveryLocation,
        etaAt: pickupAt + 10 * HOUR,
        note: task.kind === "REVISE_PLAN" ? `Revised: ${record.plan?.requestNote ?? ""}` : undefined,
      });
      break;
    }
    case "CONFIRM_PLAN":
      answerPlan(task.code, task.arg as Side, true);
      break;
    case "SUPPLIER_DEPARTS":
      recordEvent(task.code, "SUPPLIER", "DEPARTED", "Loaded and left the packhouse");
      break;
    case "ARRIVE":
      if (record.shipment.status === "DEPARTED") recordEvent(task.code, other(record.self), "ARRIVED", "Arrived at the delivery point");
      break;
    case "BUYER_ACCEPTS": {
      const short = Math.round(tx.quantity * 0.015);
      const checks = record.termSheet.terms.acceptanceCriteria.map((criterion, index) => ({ criterion, passed: index !== 2 }));
      recordAcceptance(task.code, {
        deliveredQty: tx.quantity,
        checks,
        result: "PARTIALLY_ACCEPTED",
        acceptedQty: tx.quantity - short,
        discrepancies: [{ type: "QUALITY", quantity: short, description: `${fmt(short)} kg crushed or soft on arrival` }],
        evidence: ["dock-photos.zip", "delivery-note-signed.pdf"],
        note: "Rest of the load in good condition.",
      });
      break;
    }
    case "SUPPLIER_AGREES_ACCEPTANCE":
      answerAcceptance(task.code, true, "Agreed");
      break;
    case "ACCEPT_ADJUSTMENT":
      answerAdjustment(task.code, task.arg!, other(record.self), true);
      break;
    case "CONFIRM_SETTLEMENT":
      confirmSettlement(task.code, task.arg as Side);
      break;
    case "BUYER_PAYS": {
      const due = record.obligations.find((item) => item.status === "PENDING");
      if (due) {
        declarePayment(task.code, due.id, { amount: due.amount, paidAt: Date.now(), reference: `UNC ${String(Date.now()).slice(-6)}`, evidence: "transfer-slip.pdf" });
        if (record.obligations.filter((item) => item.status === "PENDING").length > 1) schedule(task.code, "BUYER_PAYS", 12000);
      }
      break;
    }
    case "SUPPLIER_CONFIRMS_PAYMENT":
      confirmPayment(task.code, task.arg!, true);
      break;
  }
}

let clock = 0;
/** Starts the clock that runs the other side's scheduled answers. Safe to call from every layout. */
export function startFulfilmentClock() {
  if (clock) return;
  clock = window.setInterval(() => {
    const now = Date.now();
    const due = store.get().tasks.filter((task) => task.at <= now);
    if (due.length === 0) return;
    store.set((state) => ({ ...state, tasks: state.tasks.filter((task) => task.at > now) }));
    due.forEach(run);
  }, 1000);
}

// ── Labels ─────────────────────────────────────────────────────────────────

export const TERM_SHEET_LABEL: Record<TermSheetStatus, string> = { DRAFT: "Draft", SUBMITTED: "Waiting for the buyer", REVISION_REQUESTED: "Changes requested", AGREED: "Agreed" };
export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = { SUPPLIER_DELIVERS: "Supplier delivers", BUYER_PICKS_UP: "Buyer picks up", AGREED_CARRIER: "Carrier agreed by both sides" };
export const COST_BY_LABEL: Record<Terms["transportCostBy"], string> = { SUPPLIER: "Supplier", BUYER: "Buyer", SHARED: "Shared equally" };
export const CARRIER_SOURCE_LABEL: Record<CarrierSource, string> = { DIRECTORY: "Carrier from the Farmora directory", OWN_VEHICLE: "Supplier's own vehicle", BUYER_PICKUP: "Buyer collects" };
export const PLAN_LABEL: Record<PlanStatus, string> = { PROPOSED: "Waiting for confirmation", REVISION_REQUESTED: "Changes requested", CONFIRMED: "Confirmed" };
export const SHIPMENT_LABEL: Record<ShipmentStatus, string> = { PLANNED: "Not departed", DEPARTED: "On the way", ARRIVED: "Arrived" };
export const INCIDENT_LABEL: Record<IncidentType, string> = { DELAY: "Delay", DAMAGE: "Damage to goods", VEHICLE_BREAKDOWN: "Vehicle breakdown", WEATHER: "Weather", ROUTE_CHANGE: "Route change", OTHER: "Other" };
export const ACCEPTANCE_LABEL: Record<AcceptanceResult, string> = { ACCEPTED: "Accepted in full", PARTIALLY_ACCEPTED: "Accepted in part", REJECTED: "Rejected" };
export const DISCREPANCY_LABEL: Record<DiscrepancyType, string> = { SHORTAGE: "Short quantity", QUALITY: "Quality below the contract", DAMAGE: "Damaged in transit", PACKAGING: "Packaging", OTHER: "Other" };
export const CASE_KIND_LABEL: Record<CaseKind, string> = { CONTRACT: "Contract (B4)", INCIDENT: "Transport incident (B6)", ACCEPTANCE: "Acceptance dispute (B7)", SETTLEMENT: "Settlement dispute (B8)" };
