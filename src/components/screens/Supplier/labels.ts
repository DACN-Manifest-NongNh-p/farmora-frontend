// Labels, pill colours and small helpers shared by the supplier pages (components live in ui.tsx).
import type { ChangeEvent } from "react";
import { useFulfilmentState, transactionStatus } from "@/lib/fulfilmentStore";
import type { Tone } from "../Buyer/ui/parts";
import type { AuctionStatus, LotStatus, MyProposal, ProposalStatus, SupplierTransaction, VerifyStatus } from "./model/types";

export const VERIFY_LABEL: Record<VerifyStatus, string> = {
  NOT_SUBMITTED: "Not submitted",
  PENDING_VERIFICATION: "Waiting for review",
  UNDER_REVIEW: "Under review",
  NEEDS_ADDITIONAL_INFORMATION: "Action needed",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
};
export const VERIFY_TONE: Record<VerifyStatus, Tone> = { NOT_SUBMITTED: "warn", PENDING_VERIFICATION: "info", UNDER_REVIEW: "info", NEEDS_ADDITIONAL_INFORMATION: "warn", VERIFIED: "good", REJECTED: "bad" };

export const LOT_LABEL: Record<LotStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  PARTIALLY_RESERVED: "Partly reserved",
  FULLY_RESERVED: "Fully reserved",
  IN_TRANSACTION: "In transaction",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};
export const LOT_TONE: Record<LotStatus, Tone> = { DRAFT: "neutral", PUBLISHED: "info", PARTIALLY_RESERVED: "info", FULLY_RESERVED: "warn", IN_TRANSACTION: "good", COMPLETED: "good", CANCELLED: "muted", EXPIRED: "muted" };

export const MY_PROPOSAL_LABEL: Record<ProposalStatus, string> = { SUBMITTED: "Submitted", WITHDRAWN: "Withdrawn", UNDER_REVIEW: "Under review", SELECTED: "Selected", NOT_SELECTED: "Not selected", INVALID: "Invalid" };
export const MY_PROPOSAL_TONE: Record<ProposalStatus, Tone> = { SUBMITTED: "info", WITHDRAWN: "muted", UNDER_REVIEW: "info", SELECTED: "good", NOT_SELECTED: "muted", INVALID: "bad" };

export const MY_AUCTION_LABEL: Record<AuctionStatus, string> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  ACTIVE: "Taking bids",
  ENDED: "Ended: choose bids",
  PENDING_CONFIRMATION: "Waiting for buyers",
  COMPLETED: "Completed",
  NO_WINNER: "No winner",
  CANCELLED: "Cancelled",
};
export const MY_AUCTION_TONE: Record<AuctionStatus, Tone> = { DRAFT: "neutral", SCHEDULED: "info", ACTIVE: "info", ENDED: "warn", PENDING_CONFIRMATION: "info", COMPLETED: "good", NO_WINNER: "muted", CANCELLED: "muted" };

/** What the proposal shows to the supplier: the award or the negotiation outranks the plain status. */
export function proposalState(proposal: MyProposal): { label: string; tone: Tone } {
  if (proposal.award?.status === "PENDING_SUPPLIER_CONFIRMATION") return { label: "Awarded: confirm", tone: "warn" };
  if (proposal.award?.status === "CONFIRMED") return { label: "Award confirmed", tone: "good" };
  if (proposal.award?.status === "DECLINED") return { label: "Award declined", tone: "muted" };
  const round = proposal.rounds.at(-1);
  if (round?.status === "PENDING") return round.by === "BUYER" ? { label: "Buyer proposed terms", tone: "warn" } : { label: "Waiting for the buyer", tone: "info" };
  return { label: MY_PROPOSAL_LABEL[proposal.status], tone: MY_PROPOSAL_TONE[proposal.status] };
}

/** A transaction's status follows its term sheet, contract and fulfilment (B4–B8). */
export function useTxStatus() {
  const { records } = useFulfilmentState();
  return (tx: SupplierTransaction) => (records[tx.code] ? transactionStatus(records[tx.code]) : tx.status);
}

export const fileName = (event: ChangeEvent<HTMLInputElement>) => event.target.files?.[0]?.name ?? "";
