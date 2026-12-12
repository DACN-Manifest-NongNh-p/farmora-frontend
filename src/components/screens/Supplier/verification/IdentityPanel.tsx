// B0.1–B0.2: who the supplier is, and the papers that prove it, filled next to the details they prove.
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import { Field } from "../../Buyer/ui/parts";
import { CoordinatorAsk, FormSection, HeadActions, PaperFields, requestedDocuments, ServerProblem, Timeline, usePapers } from "@/components/verification/VerificationKit";
import { supplierApi, useAction } from "@/lib/verification/api";
import { canSubmit, formatWhen, ownerCanEdit, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { SupplierProfile, SupplierProfileInput, SupplierType } from "@/lib/verification/types";
import { getKeycloakIdentity } from "@/lib/keycloak";

const TYPES: { type: SupplierType; hint: string }[] = [
  { type: "INDIVIDUAL_FARMER", hint: "Citizen ID" },
  { type: "HOUSEHOLD_BUSINESS", hint: "Household registration · owner's ID" },
  { type: "COOPERATIVE", hint: "Cooperative registration · representative's ID" },
  { type: "ENTERPRISE", hint: "Business registration · representative's ID" },
];

const CRITICAL: (keyof SupplierProfileInput)[] = ["supplierType", "legalName", "identityDocNo", "taxCode", "businessRegNo", "representative"];

/** The registration certificate each type holds; every type also gives a citizen ID. */
const CERTIFICATE: Partial<Record<SupplierType, string>> = {
  HOUSEHOLD_BUSINESS: "HOUSEHOLD_BUSINESS_CERT",
  COOPERATIVE: "COOPERATIVE_CERT",
  ENTERPRISE: "BUSINESS_REGISTRATION_CERT",
};

const toInput = (profile: SupplierProfile): SupplierProfileInput => {
  const account = getKeycloakIdentity();
  return {
    supplierType: (profile.supplierType as SupplierType) ?? "",
    legalName: profile.legalName ?? "",
    address: profile.address ?? "",
    contactName: profile.contactName ?? (profile.created ? "" : account.name),
    contactPhone: profile.contactPhone ?? (profile.created ? "" : account.phone),
    contactEmail: profile.contactEmail ?? (profile.created ? "" : account.email),
    representative: profile.representative ?? "",
    taxCode: profile.taxCode ?? "",
    businessRegNo: profile.businessRegNo ?? "",
    identityDocNo: profile.identityDocNo ?? "",
  };
};

export const FIELD_LABEL: Partial<Record<keyof SupplierProfileInput, string>> = {
  legalName: "Name",
  identityDocNo: "Citizen ID number",
  address: "Address",
  contactPhone: "Phone",
  businessRegNo: "Registration number",
  taxCode: "Enterprise / cooperative code",
  representative: "Owner or representative",
};

/** Required profile fields of the type, by key. */
export function requiredKeys(type: SupplierType | ""): (keyof SupplierProfileInput)[] {
  switch (type) {
    case "INDIVIDUAL_FARMER":
      return ["legalName", "identityDocNo", "address", "contactPhone"];
    case "HOUSEHOLD_BUSINESS":
      return ["legalName", "businessRegNo", "address", "representative", "identityDocNo", "contactPhone"];
    case "COOPERATIVE":
    case "ENTERPRISE":
      return ["legalName", "taxCode", "address", "representative", "identityDocNo", "contactPhone"];
    default:
      return [];
  }
}

/** The identity step: saved as a draft here, sent with the production areas from the last step. */
export function IdentityPanel({ profile, onChange, actionsSlot, highlight, onNext }: { profile: SupplierProfile; onChange: (next: SupplierProfile) => void; actionsSlot: HTMLElement | null; highlight?: boolean; onNext: () => void }) {
  const saved = useMemo(() => toInput(profile), [profile]);
  const [draft, setDraft] = useState<SupplierProfileInput>(saved);
  const [tried, setTried] = useState(!!highlight);
  const { busy, problem, run } = useAction();
  useEffect(() => setDraft(saved), [saved]);

  const status = profile.review.status;
  const editable = ownerCanEdit(status);
  const type = draft.supplierType;
  const farmer = type === "INDIVIDUAL_FARMER";
  const certificate = type ? CERTIFICATE[type] : undefined;
  const requested = requestedDocuments(profile.review, profile.decisions);
  const required = useMemo(() => (type ? [...(certificate ? [certificate] : []), "IDENTITY_CARD"] : []), [type, certificate]);
  const extra = useMemo(() => requested.filter((item) => !required.includes(item)), [requested, required]);
  const shown = useMemo(() => [...required, ...extra], [required, extra]);
  const papers = usePapers(shown, profile.documents);

  // A farmer is their own contact.
  const input = farmer ? { ...draft, contactName: draft.legalName } : draft;
  const profileDirty = JSON.stringify(input) !== JSON.stringify(farmer ? { ...saved, contactName: saved.legalName } : saved);
  const dirty = profileDirty || papers.dirty;
  const critical = status === "VERIFIED" && (CRITICAL.some((key) => draft[key] !== saved[key]) || papers.dirty);
  const server = problem?.fields ?? {};
  const keys = requiredKeys(type);
  const empty = keys.filter((key) => !draft[key].trim());
  const errors: Record<string, string> = { ...(tried ? Object.fromEntries(empty.map((key) => [key, "Required"])) : {}), ...server };
  const done = (...fields: (keyof SupplierProfileInput)[]) => fields.every((key) => !keys.includes(key) || draft[key].trim());
  const paperDone = (doc?: string) => !doc || !papers.incomplete.includes(doc);

  const set = <K extends keyof SupplierProfileInput>(key: K, value: SupplierProfileInput[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const text = (key: keyof SupplierProfileInput, label: string, options: { type?: string; wide?: boolean; placeholder?: string; inputMode?: "numeric" | "tel" | "email"; autoComplete?: string; digits?: boolean } = {}) => (
    <Field label={label} required={keys.includes(key)} error={errors[key]} wide={options.wide}>
      <input
        type={options.type ?? "text"}
        value={draft[key]}
        disabled={!editable}
        placeholder={options.placeholder}
        inputMode={options.inputMode}
        autoComplete={options.autoComplete}
        maxLength={options.digits ? 12 : undefined}
        onChange={(event) => set(key, (options.digits ? event.target.value.replace(/\D/g, "") : event.target.value) as never)}
      />
    </Field>
  );
  const paper = (doc: string, heading?: boolean) => <PaperFields key={doc} papers={papers} type={doc} editable={editable} heading={heading} serverErrors={server} />;

  const save = async () => {
    if (profileDirty || !profile.created) {
      const next = await run("save", () => supplierApi.save(input));
      if (!next) return false;
      onChange(next);
    }
    const next = await papers.save((doc, fields) => run("save", () => supplierApi.declare(doc, fields)));
    if (next === null) return false;
    if (next) onChange(next);
    return true;
  };
  useEffect(() => {
    if (highlight) papers.showMissing();
    // Only when the page opens this step to show what is missing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight]);
  const next = async () => {
    if (dirty && !(await save())) return;
    setTried(true);
    onNext();
  };

  const actions = <HeadActions status={status} editable={editable} busy={busy} dirty={dirty} canSend={false} saveLabel={canSubmit(status) ? "Save draft" : "Save changes"} onSave={() => void save()} />;
  const contact = (
    <>
      {text("contactPhone", "Phone", { type: "tel", inputMode: "tel", placeholder: "0912 345 678", autoComplete: "tel" })}
      {text("contactEmail", "Email", { type: "email", inputMode: "email", autoComplete: "email" })}
    </>
  );

  return (
    <div className="vf-page vf-identity">
      {actionsSlot && createPortal(actions, actionsSlot)}
      <CoordinatorAsk review={profile.review} decisions={profile.decisions} />
      {(status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW") && (
        <p className="vf-meta">
          Submitted {formatWhen(profile.review.submittedAt)}
          {profile.review.assignedCoordinatorName && ` · reviewing: ${profile.review.assignedCoordinatorName}`}
        </p>
      )}
      {status === "VERIFIED" && profile.review.verifiedAt && <p className="vf-meta">Verified {formatWhen(profile.review.verifiedAt)}</p>}
      {critical && <p className="bf-callout bf-callout--warn">Saving sends your identity for re-verification.</p>}
      <ServerProblem problem={problem} />

      <FormSection title="Supplier type" done={!!type}>
        <div className="vf-types" role="group" aria-label="Supplier type">
          {TYPES.map((item) => (
            <button key={item.type} type="button" className="vf-type" aria-pressed={type === item.type} disabled={!editable} onClick={() => set("supplierType", item.type)}>
              <strong>{SUPPLIER_TYPE_LABEL[item.type]}</strong>
              <small>{item.hint}</small>
            </button>
          ))}
        </div>
        {errors.supplierType && <small className="bf-error">{errors.supplierType}</small>}
      </FormSection>

      {farmer && (
        <FormSection title="Personal details" done={done(...keys) && paperDone("IDENTITY_CARD")}>
          <div className="bf-grid">
            {text("legalName", "Full name", { autoComplete: "name" })}
            {text("identityDocNo", "Citizen ID number", { inputMode: "numeric", placeholder: "12 digits", digits: true })}
            {paper("IDENTITY_CARD")}
            {text("address", "Permanent address", { wide: true, autoComplete: "street-address" })}
            {contact}
          </div>
        </FormSection>
      )}

      {type && !farmer && certificate && (
        <>
          <FormSection title={type === "HOUSEHOLD_BUSINESS" ? "Household business" : type === "COOPERATIVE" ? "Cooperative" : "Company"} done={done("legalName", "businessRegNo", "taxCode", "address") && paperDone(certificate)}>
            <div className="bf-grid">
              {text("legalName", type === "HOUSEHOLD_BUSINESS" ? "Business name" : type === "COOPERATIVE" ? "Cooperative name" : "Company name", { wide: true, autoComplete: "organization" })}
              {type === "HOUSEHOLD_BUSINESS"
                ? text("businessRegNo", "Registration number")
                : text("taxCode", type === "COOPERATIVE" ? "Cooperative code" : "Enterprise code", { inputMode: "numeric", placeholder: "10 digits", digits: true })}
              {paper(certificate)}
              {text("address", type === "HOUSEHOLD_BUSINESS" ? "Business address" : "Head office address", { wide: true, autoComplete: "street-address" })}
            </div>
          </FormSection>

          <FormSection title={type === "HOUSEHOLD_BUSINESS" ? "Owner" : "Legal representative"} done={done("representative", "identityDocNo") && paperDone("IDENTITY_CARD")}>
            <div className="bf-grid">
              {text("representative", "Full name", { autoComplete: "name" })}
              {text("identityDocNo", "Citizen ID number", { inputMode: "numeric", placeholder: "12 digits", digits: true })}
              {paper("IDENTITY_CARD")}
            </div>
          </FormSection>

          <FormSection title="Contact" done={done("contactPhone")}>
            <div className="bf-grid bf-grid--3">
              {text("contactName", "Contact person", { autoComplete: "name" })}
              {contact}
            </div>
          </FormSection>
        </>
      )}

      {extra.length > 0 && (
        <FormSection title="Requested by the coordinator" done={extra.every(paperDone)}>
          <div className="bf-grid">{extra.map((doc) => paper(doc, true))}</div>
        </FormSection>
      )}

      {type && (
        <div className="vf-step-foot">
          <button type="button" className="ph-btn ph-btn--primary" disabled={!!busy} onClick={() => void next()}>
            {dirty ? "Save and continue" : "Continue"} <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {(profile.decisions.length > 0 || profile.history.length > 0) && (
        <FormSection title="History">
          <Timeline decisions={profile.decisions} history={profile.history} />
        </FormSection>
      )}
    </div>
  );
}
