// Verification requests: what a supplier (B0) or a buyer (B0-Buyer) sends for checking, and the
// coordinator's decision. One store for every area: the supplier and buyer areas write requests and
// apply decisions to their own profile; the coordinator's queue reads and decides them.
//
//   B0.2  SUPPLIER_IDENTITY    identity / legal documents of the supplier       → VERIFIED
//   B0.4  PRODUCTION_AREA      one production area (documents, PUC, field check) → VERIFIED
//   B0B.3 BUYER                business first (UNDER_REVIEW), then the representative → VERIFIED
import { createStore } from "./store";

export type VerificationSubject = "SUPPLIER_IDENTITY" | "PRODUCTION_AREA" | "BUYER";
export type RequestStatus = "PENDING_VERIFICATION" | "UNDER_REVIEW" | "NEEDS_ADDITIONAL_INFORMATION" | "VERIFIED" | "REJECTED";
export type Decision = "VERIFIED" | "NEEDS_ADDITIONAL_INFORMATION" | "REJECTED" | "BUSINESS_VERIFIED";

export type VerificationRequest = {
  id: string;
  subject: VerificationSubject;
  /** Supplier name, area code or buyer name: what the decision applies to. */
  ref: string;
  party: string;
  title: string;
  facts: [string, string][];
  documents: string[];
  /** PRODUCTION_AREA: a PUC was declared and must be checked against the registry (FR-B0-28). */
  puc?: string;
  submittedAt: number;
  status: RequestStatus;
  note?: string;
  /** PRODUCTION_AREA: the coordinator confirmed the PUC / asked for a field check. */
  pucChecked?: boolean;
  fieldCheck?: boolean;
  decidedAt?: number;
  /** True for requests from the signed-in demo supplier / buyer, which apply decisions back. */
  live?: boolean;
};

export const SUBJECT_LABEL: Record<VerificationSubject, string> = {
  SUPPLIER_IDENTITY: "Supplier identity (B0.2)",
  PRODUCTION_AREA: "Production area (B0.4)",
  BUYER: "Buyer business & representative (B0B.3–B0B.4)",
};

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  PENDING_VERIFICATION: "Waiting",
  UNDER_REVIEW: "Business checked",
  NEEDS_ADDITIONAL_INFORMATION: "More information asked",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
};

const now = Date.now();
const HOUR = 3_600_000;

/** Other parties' requests, so the queue has work in it from the start. */
const seed = (): VerificationRequest[] => [
  {
    id: "VR-1201",
    subject: "SUPPLIER_IDENTITY",
    ref: "Tan Lap Vegetable Cooperative",
    party: "Tan Lap Vegetable Cooperative",
    title: "Cooperative · Lam Dong",
    facts: [
      ["Type", "Cooperative"],
      ["Registration number", "HTX-LDG-0311"],
      ["Tax code", "5801234598"],
      ["Representative", "Tran Van Lap (Chair)"],
      ["Address", "Xuan Truong, Da Lat, Lam Dong"],
    ],
    documents: ["Cooperative registration certificate", "Representative ID"],
    submittedAt: now - 5 * HOUR,
    status: "PENDING_VERIFICATION",
  },
  {
    id: "VR-1202",
    subject: "PRODUCTION_AREA",
    ref: "PA-TGG-0077",
    party: "Cai Be Fruit Garden (household)",
    title: "PA-TGG-0077 · Hoa Loc mango orchard, 3.5 ha",
    facts: [
      ["Supplier", "Cai Be Fruit Garden (household, verified)"],
      ["Location", "Hoa Hung, Cai Be, Tien Giang · 10.33, 106.04"],
      ["Area", "3.5 ha"],
      ["Land use right", "Own land (certificate)"],
      ["Crops", "Mango · Cat Hoa Loc · 3.5 ha · VietGAP"],
    ],
    documents: ["Land use certificate", "Field photos"],
    puc: "PUC-TGG-0077",
    submittedAt: now - 26 * HOUR,
    status: "PENDING_VERIFICATION",
  },
  {
    id: "VR-1203",
    subject: "BUYER",
    ref: "Phuong Nam Export JSC",
    party: "Phuong Nam Export JSC",
    title: "Enterprise · Ho Chi Minh City",
    facts: [
      ["Business type", "Joint-stock company"],
      ["Registration number", "0316789012"],
      ["Representative", "Le Minh Chau · Purchasing director (authorised)"],
      ["Address", "Ward 3, Binh Thanh, Ho Chi Minh City"],
    ],
    documents: ["Business registration certificate", "Letter of authorisation"],
    submittedAt: now - 3 * HOUR,
    status: "PENDING_VERIFICATION",
  },
];

const store = createStore<VerificationRequest[]>("farmora.verification.v1", seed);

export const useVerificationRequests = store.use;
export const getVerificationRequests = store.get;

/** A party submits (or sends again): one open request per subject and ref. */
export function submitVerification(input: Omit<VerificationRequest, "id" | "submittedAt" | "status" | "note" | "decidedAt">) {
  store.set((all) => {
    const rest = all.filter((item) => !(item.subject === input.subject && item.ref === input.ref));
    return [{ ...input, id: `VR-${Math.floor(Date.now() / 1000) % 100000}`, submittedAt: Date.now(), status: "PENDING_VERIFICATION" }, ...rest];
  });
}

export const isOpenRequest = (item: VerificationRequest) => item.status === "PENDING_VERIFICATION" || item.status === "UNDER_REVIEW";

/**
 * The coordinator's decision. A buyer is checked in two steps (business, then representative); a
 * production area with a PUC can only be verified once the PUC is confirmed (FR-B0-28).
 */
export function decideVerification(id: string, decision: Decision, note?: string, checks?: { pucChecked?: boolean; fieldCheck?: boolean }): string | null {
  const item = store.get().find((entry) => entry.id === id);
  if (!item || !isOpenRequest(item)) return "This request is no longer open.";
  if ((decision === "NEEDS_ADDITIONAL_INFORMATION" || decision === "REJECTED") && !note?.trim()) return "Write what is missing or why; the party sees it.";
  if (decision === "BUSINESS_VERIFIED" && item.subject !== "BUYER") return "Only a buyer is checked in two steps.";
  if (decision === "VERIFIED" && item.subject === "BUYER" && item.status !== "UNDER_REVIEW") return "Check the business first, then the representative.";
  if (decision === "VERIFIED" && item.subject === "PRODUCTION_AREA" && item.puc && !checks?.pucChecked) return "Confirm the PUC against the registry first.";
  const status: RequestStatus = decision === "BUSINESS_VERIFIED" ? "UNDER_REVIEW" : decision;
  store.set((all) => all.map((entry) => (entry.id === id ? { ...entry, ...checks, status, note: note?.trim() || undefined, decidedAt: Date.now() } : entry)));
  return null;
}

export function latestFor(subject: VerificationSubject, ref: string, all = store.get()) {
  return all.find((item) => item.subject === subject && item.ref === ref);
}
