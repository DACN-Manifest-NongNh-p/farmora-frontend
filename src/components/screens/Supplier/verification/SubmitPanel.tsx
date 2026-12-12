// The last step: what will go to the coordinator, what is still missing, and the one Submit for all of it.
import type { ReactNode } from "react";
import { Check, ChevronRight, Clock, MapPin, ShieldCheck } from "lucide-react";
import { StatusPill } from "@/components/verification/VerificationKit";
import { DOCUMENT_LABEL, formatWhen } from "@/lib/verification/labels";
import type { Area, Doc, Review, SupplierProfile, SupplierProfileInput } from "@/lib/verification/types";
import { FIELD_LABEL, requiredKeys } from "./IdentityPanel";

const usable = (doc: Doc) => doc.status === "PENDING" || doc.status === "ACCEPTED";
const missingDocs = (required: string[], documents: Doc[]) => required.filter((type) => !documents.some((doc) => doc.documentType === type && usable(doc))).map((type) => DOCUMENT_LABEL[type] ?? type);

/** A draft, sent back, or rejected after the wait: it goes with the next submission. */
export function toSend(review: Review) {
  const status = review.status;
  return status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || (status === "REJECTED" && (!review.resubmitAvailableAt || new Date(review.resubmitAvailableAt) <= new Date()));
}

export function identityMissing(profile: SupplierProfile): string[] {
  if (!profile.supplierType) return ["Supplier type"];
  const keys = requiredKeys(profile.supplierType as SupplierProfileInput["supplierType"]);
  const fields = keys.filter((key) => !String(profile[key as keyof SupplierProfile] ?? "").trim()).map((key) => FIELD_LABEL[key] ?? key);
  return [...fields, ...missingDocs(profile.requiredDocumentTypes, profile.documents)];
}

export function areaMissing(area: Area): string[] {
  const out: string[] = [];
  if (!area.areaName?.trim()) out.push("Area name");
  if (!area.province?.trim() || !area.ward?.trim() || !area.detailAddress?.trim()) out.push("Address");
  if (!(Number(area.totalAreaHa) > 0)) out.push("Total area");
  if (!area.ownershipType) out.push("Land use right");
  if (area.crops.length === 0) out.push("Crops");
  return [...out, ...missingDocs(area.requiredDocumentTypes, area.documents)];
}

/** Whether the one submission can go: something to send, nothing missing, and an area with a first identity. */
export function submission(profile: SupplierProfile, areas: Area[]) {
  const identity = toSend(profile.review);
  const sending = areas.filter((area) => toSend(area.review));
  const blocked = (identity && identityMissing(profile).length > 0) || sending.some((area) => areaMissing(area).length > 0);
  const needsArea = profile.review.status === "NOT_SUBMITTED" && sending.length === 0;
  return { identity, sending, ready: (identity || sending.length > 0) && !blocked && !needsArea, needsArea, nothing: !identity && sending.length === 0 };
}

function Row({ icon, title, review, missing, sending, onOpen }: { icon: ReactNode; title: string; review: Review; missing: string[]; sending: boolean; onOpen: () => void }) {
  const ok = missing.length === 0;
  return (
    <li>
      <button type="button" className={sending && !ok ? "vf-sum-row is-missing" : "vf-sum-row"} onClick={onOpen}>
        <span className="vf-sum-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="vf-sum-text">
          <strong>{title}</strong>
          {sending ? ok ? <small className="is-ok"><Check size={12} aria-hidden="true" /> Complete</small> : <small>Missing: {missing.join(", ")}</small> : <small>{review.submittedAt ? `Sent ${formatWhen(review.submittedAt)}` : ""}</small>}
        </span>
        <StatusPill status={review.status} />
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

export function SubmitPanel({ profile, areas, onOpenIdentity, onOpenArea, onAddArea }: { profile: SupplierProfile; areas: Area[]; onOpenIdentity: () => void; onOpenArea: (id: string) => void; onAddArea: () => void }) {
  const state = submission(profile, areas);
  const waiting = [profile.review, ...areas.map((area) => area.review)].some((review) => review.status === "PENDING_VERIFICATION" || review.status === "UNDER_REVIEW");
  return (
    <div className="vf-page vf-identity">
      {state.nothing && waiting && (
        <p className="bf-callout">
          <Clock size={15} aria-hidden="true" /> Sent. A coordinator is checking your profile and areas.
        </p>
      )}
      {state.needsArea && (
        <p className="bf-callout bf-callout--warn">
          Declare at least one production area.{" "}
          <button type="button" className="ph-link-btn" onClick={onAddArea}>
            Declare an area
          </button>
        </p>
      )}
      <section className="ph-card vf-section">
        <header className="vf-section-head">
          <h2>{state.nothing ? "Your verification" : "Will be sent"}</h2>
        </header>
        <ul className="vf-sum">
          <Row icon={<ShieldCheck size={17} />} title={profile.legalName || "Identity"} review={profile.review} missing={identityMissing(profile)} sending={state.identity} onOpen={onOpenIdentity} />
          {areas.map((area) => (
            <Row key={area.id} icon={<MapPin size={17} />} title={`${area.areaName} · ${area.areaCode}`} review={area.review} missing={areaMissing(area)} sending={toSend(area.review)} onOpen={() => onOpenArea(area.id)} />
          ))}
        </ul>
      </section>
    </div>
  );
}
