// One request under review: everything the party sent on the left, the decision on the right.
// Only the coordinator who took the request can check documents and decide.
import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, ExternalLink, MailCheck, RotateCcw, X } from "lucide-react";
import { Facts, Field, PageHead, Pill } from "../../Buyer/ui/parts";
import { DocumentChecklist, FormSection, LoadFailed, Loading, ServerProblem, StatusPill, Timeline } from "@/components/verification/VerificationKit";
import { coordinatorApi, useAction, useResource } from "@/lib/verification/api";
import {
  AREA_DOCUMENTS,
  BUSINESS_TYPE_LABEL,
  BUYER_DOCUMENTS,
  DOCUMENT_LABEL,
  formatDay,
  formatWait,
  formatWhen,
  FREQUENCY_LABEL,
  isOpen,
  METHOD_LABEL,
  OWNERSHIP_LABEL,
  REP_TYPE_LABEL,
  SEASON_LABEL,
  SUBJECT_LABEL,
  SUPPLIER_DOCUMENTS,
  SUPPLIER_TYPE_LABEL,
} from "@/lib/verification/labels";
import type { BusinessType, Doc, DocumentStatus, Frequency, RepType, SubjectDetail, SubjectPath, SupplierType } from "@/lib/verification/types";
import { getKeycloakSubject } from "@/lib/keycloak";
import { refreshOpenQueue } from "./openQueue";

type Reviewed = NonNullable<SubjectDetail["supplier"] | SubjectDetail["area"] | SubjectDetail["buyer"]>;

const subjectOf = (detail: SubjectDetail): Reviewed => (detail.supplier ?? detail.area ?? detail.buyer) as Reviewed;
const titleOf = (detail: SubjectDetail) => detail.supplier?.legalName ?? (detail.area ? `${detail.area.areaName} · ${detail.area.areaCode}` : null) ?? detail.buyer?.businessName ?? "Request";

export function VerificationReviewPage() {
  const { kind = "suppliers", id = "" } = useParams<{ kind: SubjectPath; id: string }>();
  const resource = useResource(() => coordinatorApi.detail(kind, id), [kind, id]);
  const action = useAction();
  const apply = async (name: string, call: () => Promise<SubjectDetail>) => {
    const next = await action.run(name, call);
    if (next) {
      resource.replace(next);
      void refreshOpenQueue();
    }
    return next;
  };

  if (resource.error && !resource.data) {
    return (
      <main className="ph-main bf-page">
        <BackLink />
        <LoadFailed problem={resource.error} onRetry={resource.reload} />
      </main>
    );
  }
  if (!resource.data) {
    return (
      <main className="ph-main bf-page">
        <BackLink />
        <Loading />
      </main>
    );
  }

  const detail = resource.data;
  const subject = subjectOf(detail);
  const review = subject.review;
  const me = getKeycloakSubject();
  const mine = review.status === "UNDER_REVIEW" && review.assignedCoordinatorId === me;
  const takenByOther = review.status === "UNDER_REVIEW" && !mine;
  const waiting = review.submittedAt ? Math.floor((Date.now() - Date.parse(review.submittedAt)) / 3_600_000) : 0;
  const problems = Object.entries(detail.autoCheckProblems ?? {});

  return (
    <main className="ph-main bf-page vf-page">
      <BackLink />
      <PageHead
        eyebrow={SUBJECT_LABEL[detail.subjectType]}
        title={titleOf(detail)}
        summary={
          <span className="vf-review-head">
            <span className="vf-meta">
              {review.reviewRound > 0 && <span>Round {review.reviewRound}</span>}
              {review.submittedAt && <span>Submitted {formatWhen(review.submittedAt)}</span>}
              {isOpen(review.status) && <span>Waiting {formatWait(waiting)}</span>}
              {review.assignedCoordinatorName && <span>Reviewer: {mine ? "you" : review.assignedCoordinatorName}</span>}
            </span>
          </span>
        }
        actions={
          <>
            <StatusPill status={review.status} />
            {review.status === "PENDING_VERIFICATION" && (
              <button type="button" className="ph-btn ph-btn--primary" disabled={!!action.busy} onClick={() => void apply("claim", () => coordinatorApi.claim(kind, id))}>
                Start review
              </button>
            )}
            {mine && (
              <button type="button" className="ph-btn" disabled={!!action.busy} onClick={() => void apply("release", () => coordinatorApi.release(kind, id))}>
                Return to queue
              </button>
            )}
          </>
        }
      />
      {!mine && <ServerProblem problem={action.problem} />}

      <div className="bf-columns">
        <div className="bf-col-main vf-page">
          {problems.length > 0 && (
            <section className="ph-card vf-section">
              <h2 className="bf-h2">
                <AlertTriangle size={16} aria-hidden="true" /> Automatic checks
              </h2>
              <ul className="vf-auto">
                {problems.map(([field, message]) => (
                  <li key={field}>
                    <strong>{DOCUMENT_LABEL[field.replace("documents.", "")] ?? field}</strong>: {message}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {detail.owner && (
            <FormSection title="Account">
              <Facts
                items={[
                  ["Name", detail.owner.name ?? detail.owner.username],
                  [
                    "Email",
                    detail.owner.email && (
                      <>
                        {detail.owner.email}{" "}
                        {detail.owner.emailVerified ? (
                          <Pill tone="good">
                            <MailCheck size={12} /> verified
                          </Pill>
                        ) : (
                          <Pill tone="warn">not verified</Pill>
                        )}
                      </>
                    ),
                  ],
                  ["Phone", detail.owner.phone],
                ]}
              />
            </FormSection>
          )}

          {detail.supplier && <SupplierFacts detail={detail} />}
          {detail.area && <AreaFacts detail={detail} />}
          {detail.buyer && <BuyerFacts detail={detail} />}

          <FormSection title="Documents">
            <DocumentChecklist
              required={subject.requiredDocumentTypes}
              types={detail.subjectType === "PRODUCTION_AREA" ? AREA_DOCUMENTS : detail.subjectType === "BUYER" ? BUYER_DOCUMENTS : SUPPLIER_DOCUMENTS}
              documents={subject.documents}
              editable={false}
              onOpen={(doc) => void action.run("open", () => coordinatorApi.openDocument(kind, id, doc.id))}
              rowActions={mine ? (doc) => <DocReview doc={doc} busy={!!action.busy} onReview={(status, note) => apply("doc", () => coordinatorApi.reviewDocument(kind, id, doc.id, status, note))} /> : undefined}
            />
          </FormSection>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-sticky vf-side">
            {mine ? (
              detail.buyer ? (
                <BuyerStagePanel detail={detail} action={action} apply={apply} id={id} />
              ) : (
                <DecisionPanel detail={detail} action={action} apply={apply} kind={kind} id={id} />
              )
            ) : review.status === "PENDING_VERIFICATION" ? (
              <>
                <h2>Decision</h2>
                <p className="ph-muted">Start the review to check documents and decide.</p>
              </>
            ) : takenByOther ? (
              <>
                <h2>Decision</h2>
                <p className="ph-muted">{review.assignedCoordinatorName ?? "Another coordinator"} is reviewing this.</p>
              </>
            ) : review.status === "VERIFIED" ? (
              <ReverifyPanel action={action} onSend={(reason) => apply("reverify", () => coordinatorApi.reverify(kind, id, reason))} />
            ) : (
              <>
                <h2>Decision</h2>
                <p className="ph-muted">{review.status === "NEEDS_ADDITIONAL_INFORMATION" ? "Waiting for the party." : review.status === "REJECTED" ? "Rejected." : "Not submitted yet."}</p>
                {review.note && <p className="bf-callout bf-callout--warn">{review.note}</p>}
              </>
            )}
            {detail.area && mine && <InspectionPanel detail={detail} action={action} apply={apply} id={id} />}
            <Timeline decisions={subject.decisions} history={subject.history} viewer="coordinator" />
          </section>
        </aside>
      </div>
    </main>
  );
}

function BackLink() {
  return (
    <Link to="/coordinator/verification" className="ph-back">
      <ArrowLeft size={16} /> Queue
    </Link>
  );
}

// ── What the party sent ─────────────────────────────────────────────────────

function SupplierFacts({ detail }: { detail: SubjectDetail }) {
  const s = detail.supplier!;
  return (
    <FormSection title="Identity">
      <Facts
        items={[
          ["Type", s.supplierType ? SUPPLIER_TYPE_LABEL[s.supplierType as SupplierType] : undefined],
          ["Legal name", s.legalName],
          ["Citizen ID", s.identityDocNo],
          ["Tax code", s.taxCode],
          ["Registration number", s.businessRegNo],
          ["Representative", s.representative],
          ["Address", s.address],
          ["Contact", [s.contactName, s.contactPhone, s.contactEmail].filter(Boolean).join(" · ")],
        ]}
      />
    </FormSection>
  );
}

function AreaFacts({ detail }: { detail: SubjectDetail }) {
  const a = detail.area!;
  const pinned = a.latitude !== null && a.longitude !== null;
  return (
    <>
      <FormSection title="Location and land">
        <Facts
          items={[
            ["Address", [a.detailAddress, a.ward, a.province].filter(Boolean).join(", ")],
            [
              "Location",
              <>
                {a.locationSource === "SUGGESTION" ? <Pill tone="good">Map suggestion</Pill> : <Pill tone="warn">Typed by hand</Pill>}{" "}
                {pinned && (
                  <a href={`https://www.openstreetmap.org/?mlat=${a.latitude}&mlon=${a.longitude}#map=16/${a.latitude}/${a.longitude}`} target="_blank" rel="noreferrer">
                    {Number(a.latitude).toFixed(5)}, {Number(a.longitude).toFixed(5)} <ExternalLink size={12} />
                  </a>
                )}
                {a.locationConfirmed && " · confirmed"}
              </>,
            ],
            ["Total area", `${Number(a.totalAreaHa)} ha`],
            ["Land use right", OWNERSHIP_LABEL[a.ownershipType]],
            ["PUC", a.puc ? `${a.puc}${a.pucVerified ? " · checked" : ""}` : undefined],
          ]}
        />
      </FormSection>
      <FormSection title={`Crops (${a.crops.length})`}>
        <table className="vf-table">
          <thead>
            <tr>
              <th>Crop</th>
              <th>Area</th>
              <th>Method</th>
              <th>Season</th>
              <th>Planting → harvest</th>
            </tr>
          </thead>
          <tbody>
            {a.crops.map((crop) => (
              <tr key={crop.cropNo}>
                <td>
                  {crop.productName} · {crop.varietyName}
                </td>
                <td>{Number(crop.cultivationAreaHa)} ha</td>
                <td>{crop.cultivationMethod ? METHOD_LABEL[crop.cultivationMethod] : "—"}</td>
                <td>{crop.season ? SEASON_LABEL[crop.season] : "—"}</td>
                <td>{crop.plantingDate || crop.harvestDate ? `${formatDay(crop.plantingDate) || "—"} → ${formatDay(crop.harvestDate) || "—"}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </FormSection>
    </>
  );
}

function BuyerFacts({ detail }: { detail: SubjectDetail }) {
  const b = detail.buyer!;
  const stage = b.review.status === "UNDER_REVIEW" ? b.currentStage : null;
  const mark = (on: boolean) => (on ? <Pill tone="info">Checking now</Pill> : undefined);
  return (
    <>
      <FormSection title="Business" aside={mark(stage === "BUSINESS")}>
        <Facts
          items={[
            ["Name", b.businessName],
            ["Type", b.businessType ? BUSINESS_TYPE_LABEL[b.businessType as BusinessType] : undefined],
            ["Registration number", b.businessRegNo],
            ["Tax code", b.taxCode],
            ["Industry", b.industry],
            ["Contact", [b.businessEmail, b.businessPhone].filter(Boolean).join(" · ")],
            ["Website", b.website],
            ["Address", [b.streetAddress, b.ward, b.province, b.country].filter(Boolean).join(", ")],
          ]}
        />
      </FormSection>
      <FormSection title="Representative" aside={mark(stage === "REPRESENTATIVE")}>
        <Facts
          items={[
            ["Type", b.repType ? REP_TYPE_LABEL[b.repType as RepType] : undefined],
            ["Name", [b.repName, b.repPosition].filter(Boolean).join(", ")],
            ["Contact", [b.repEmail, b.repPhone].filter(Boolean).join(" · ")],
            ["Authorisation until", formatDay(b.authorizationExpiryDate)],
          ]}
        />
      </FormSection>
      {(b.expectedPurchaseVolume || b.procurementFrequency || b.preferredProvinces.length > 0) && (
        <FormSection title="Procurement">
          <Facts
            items={[
              ["Volume", b.expectedPurchaseVolume],
              ["Frequency", b.procurementFrequency ? FREQUENCY_LABEL[b.procurementFrequency as Frequency] : undefined],
              ["Regions", b.preferredProvinces.join(", ")],
            ]}
          />
        </FormSection>
      )}
    </>
  );
}

// ── Checks and decisions ────────────────────────────────────────────────────

type Action = ReturnType<typeof useAction>;
type Apply = (name: string, call: () => Promise<SubjectDetail>) => Promise<SubjectDetail | undefined>;

function DocReview({ doc, busy, onReview }: { doc: Doc; busy: boolean; onReview: (status: DocumentStatus, note?: string) => Promise<unknown> }) {
  const [asking, setAsking] = useState<DocumentStatus | null>(null);
  const [note, setNote] = useState("");
  if (asking) {
    return (
      <span className="vf-doc-review vf-doc-review--note">
        <input value={note} autoFocus placeholder={asking === "REJECTED" ? "Why it is rejected" : "What to replace"} onChange={(event) => setNote(event.target.value)} />
        <button
          type="button"
          className="ph-btn ph-btn--primary"
          disabled={busy || !note.trim()}
          onClick={() =>
            void onReview(asking, note.trim()).then(() => {
              setAsking(null);
              setNote("");
            })
          }
        >
          Save
        </button>
        <button type="button" className="ph-btn" onClick={() => setAsking(null)}>
          Cancel
        </button>
      </span>
    );
  }
  return (
    <span className="vf-doc-review">
      <button type="button" className="ph-btn ph-btn--icon" aria-label="Accept" title="Accept" aria-pressed={doc.status === "ACCEPTED"} disabled={busy || doc.status === "ACCEPTED"} onClick={() => void onReview("ACCEPTED")}>
        <Check size={15} />
      </button>
      <button type="button" className="ph-btn ph-btn--icon" aria-label="Ask to replace" title="Ask to replace" disabled={busy} onClick={() => setAsking("NEEDS_REPLACEMENT")}>
        <RotateCcw size={15} />
      </button>
      <button type="button" className="ph-btn ph-btn--icon" aria-label="Reject" title="Reject" disabled={busy} onClick={() => setAsking("REJECTED")}>
        <X size={15} />
      </button>
    </span>
  );
}

type Choice = "VERIFIED" | "NEEDS_ADDITIONAL_INFORMATION" | "REJECTED";

function ChoiceButtons({ value, onChange, labels }: { value: Choice | null; onChange: (value: Choice) => void; labels: Record<Choice, string> }) {
  const tone: Record<Choice, string> = { VERIFIED: "is-good", NEEDS_ADDITIONAL_INFORMATION: "is-warn", REJECTED: "is-bad" };
  return (
    <div className="vf-decisions" role="group" aria-label="Decision">
      {(Object.keys(labels) as Choice[]).map((choice) => (
        <button key={choice} type="button" className={tone[choice]} aria-pressed={value === choice} onClick={() => onChange(choice)}>
          {labels[choice]}
        </button>
      ))}
    </div>
  );
}

function RequestedDocs({ types, value, onChange, error }: { types: string[]; value: string[]; onChange: (next: string[]) => void; error?: string }) {
  return (
    <Field group label="Documents to provide" error={error}>
      <div className="bf-checks">
        {types.map((type) => (
          <label key={type}>
            <input type="checkbox" checked={value.includes(type)} onChange={() => onChange(value.includes(type) ? value.filter((item) => item !== type) : [...value, type])} />
            {DOCUMENT_LABEL[type] ?? type}
          </label>
        ))}
      </div>
    </Field>
  );
}

/** Supplier identity or production area: one decision for the round. */
function DecisionPanel({ detail, action, apply, kind, id }: { detail: SubjectDetail; action: Action; apply: Apply; kind: SubjectPath; id: string }) {
  const area = detail.area;
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  const [docs, setDocs] = useState<string[]>([]);
  const [puc, setPuc] = useState(false);
  const [location, setLocation] = useState(false);
  const errors = action.problem?.fields ?? {};
  const pending = subjectOf(detail).documents.filter((doc) => doc.status === "PENDING").length;
  const blocked = choice === "VERIFIED" && !!area && ((!!area.puc && !puc) || (area.locationSource === "MANUAL" && !location) || (area.inspection.requested && !area.inspection.result));

  return (
    <>
      <h2>Decision</h2>
      <ChoiceButtons value={choice} onChange={setChoice} labels={{ VERIFIED: "Verify", NEEDS_ADDITIONAL_INFORMATION: "Ask for more", REJECTED: "Reject" }} />
      {choice === "VERIFIED" && area && (area.puc || area.locationSource === "MANUAL") && (
        <div className="bf-checks">
          {area.puc && (
            <label>
              <input type="checkbox" checked={puc} onChange={(event) => setPuc(event.target.checked)} /> PUC {area.puc} found in the registry
            </label>
          )}
          {area.locationSource === "MANUAL" && (
            <label>
              <input type="checkbox" checked={location} onChange={(event) => setLocation(event.target.checked)} /> Location confirmed
            </label>
          )}
          {(errors.pucConfirmed || errors.locationConfirmed) && <small className="bf-error">{errors.pucConfirmed || errors.locationConfirmed}</small>}
        </div>
      )}
      {choice === "NEEDS_ADDITIONAL_INFORMATION" && <RequestedDocs types={area ? AREA_DOCUMENTS : SUPPLIER_DOCUMENTS} value={docs} onChange={setDocs} error={errors.requestedDocumentTypes} />}
      {choice && (
        <Field label={choice === "VERIFIED" ? "Note (optional)" : "Note to the party"} error={errors.note}>
          <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      )}
      {choice === "VERIFIED" && pending > 0 && <p className="ph-muted">{pending} document{pending > 1 ? "s" : ""} not checked yet</p>}
      {area?.inspection.requested && !area.inspection.result && choice && choice !== "NEEDS_ADDITIONAL_INFORMATION" && <p className="bf-error">Record the field inspection first.</p>}
      <ServerProblem problem={action.problem} />
      <button
        type="button"
        className={choice === "REJECTED" ? "ph-btn ph-btn--warn" : "ph-btn ph-btn--primary"}
        disabled={!choice || !!action.busy || blocked || (choice !== "VERIFIED" && !note.trim()) || (choice === "NEEDS_ADDITIONAL_INFORMATION" && docs.length === 0)}
        onClick={() =>
          choice &&
          void apply("decide", () =>
            coordinatorApi.decide(kind, id, {
              decision: choice,
              note: note.trim() || undefined,
              requestedDocumentTypes: choice === "NEEDS_ADDITIONAL_INFORMATION" ? docs : undefined,
              pucConfirmed: area ? puc : undefined,
              locationConfirmed: area ? location : undefined,
            }),
          )
        }
      >
        {action.busy === "decide" ? "Saving…" : choice === "VERIFIED" ? "Verify" : choice === "REJECTED" ? "Reject" : choice ? "Send request" : "Choose a decision"}
      </button>
    </>
  );
}

/** Buyer: the business check first, then the representative check. */
function BuyerStagePanel({ detail, action, apply, id }: { detail: SubjectDetail; action: Action; apply: Apply; id: string }) {
  const buyer = detail.buyer!;
  const stage = buyer.currentStage ?? "BUSINESS";
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  const [docs, setDocs] = useState<string[]>([]);
  const [expiry, setExpiry] = useState(buyer.authorizationExpiryDate ?? "");
  useEffect(() => {
    setChoice(null);
    setNote("");
    setDocs([]);
  }, [stage]);
  const errors = action.problem?.fields ?? {};
  const authorised = stage === "REPRESENTATIVE" && buyer.repType === "AUTHORIZED_REPRESENTATIVE";
  const result = choice === "VERIFIED" ? "PASSED" : choice;

  return (
    <>
      <h2>{stage === "BUSINESS" ? "1 · Business check" : "2 · Representative check"}</h2>
      <ChoiceButtons value={choice} onChange={setChoice} labels={{ VERIFIED: "Pass", NEEDS_ADDITIONAL_INFORMATION: "Ask for more", REJECTED: "Reject" }} />
      {choice === "NEEDS_ADDITIONAL_INFORMATION" && <RequestedDocs types={BUYER_DOCUMENTS} value={docs} onChange={setDocs} error={errors.requestedDocumentTypes} />}
      {authorised && choice === "VERIFIED" && (
        <Field label="Authorisation valid until" error={errors.authorizationExpiryDate}>
          <input type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} />
        </Field>
      )}
      {choice && (
        <Field label={choice === "VERIFIED" ? "Note (optional)" : "Note to the buyer"} error={errors.note}>
          <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      )}
      <ServerProblem problem={action.problem} />
      <button
        type="button"
        className={choice === "REJECTED" ? "ph-btn ph-btn--warn" : "ph-btn ph-btn--primary"}
        disabled={!result || !!action.busy || (choice !== "VERIFIED" && !note.trim()) || (choice === "NEEDS_ADDITIONAL_INFORMATION" && docs.length === 0)}
        onClick={() =>
          result &&
          void apply("stage", () =>
            coordinatorApi.decideStage(id, {
              stage,
              result,
              note: note.trim() || undefined,
              requestedDocumentTypes: choice === "NEEDS_ADDITIONAL_INFORMATION" ? docs : undefined,
              authorizationExpiryDate: authorised && choice === "VERIFIED" && expiry ? expiry : undefined,
            }),
          )
        }
      >
        {action.busy === "stage" ? "Saving…" : choice === "VERIFIED" ? (stage === "BUSINESS" ? "Pass business check" : "Pass and verify") : choice === "REJECTED" ? "Reject" : choice ? "Send request" : "Choose a result"}
      </button>
    </>
  );
}

function InspectionPanel({ detail, action, apply, id }: { detail: SubjectDetail; action: Action; apply: Apply; id: string }) {
  const inspection = detail.area!.inspection;
  const [result, setResult] = useState("");
  let body: ReactNode;
  if (!inspection.requested) {
    body = (
      <button type="button" className="ph-btn" disabled={!!action.busy} onClick={() => void apply("inspect", () => coordinatorApi.requestInspection(id))}>
        Assign field inspection
      </button>
    );
  } else if (!inspection.result) {
    body = (
      <>
        <Field label="Inspection result">
          <textarea rows={2} value={result} onChange={(event) => setResult(event.target.value)} />
        </Field>
        <button type="button" className="ph-btn ph-btn--primary" disabled={!!action.busy || !result.trim()} onClick={() => void apply("inspect", () => coordinatorApi.recordInspection(id, result.trim()))}>
          Record result
        </button>
      </>
    );
  } else {
    body = (
      <p className="bf-callout">
        {inspection.result}
        <small className="ph-muted"> · {formatWhen(inspection.recordedAt)}</small>
      </p>
    );
  }
  return (
    <div className="vf-section">
      <h3 className="bf-h2">Field inspection</h3>
      {body}
    </div>
  );
}

function ReverifyPanel({ action, onSend }: { action: Action; onSend: (reason: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <>
      <h2>Verified</h2>
      {open ? (
        <>
          <Field label="Reason (shown to the party)" error={action.problem?.fields.reason}>
            <textarea rows={3} value={reason} autoFocus onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className="bf-stack">
            <button type="button" className="ph-btn ph-btn--warn" disabled={!!action.busy || !reason.trim()} onClick={() => void onSend(reason.trim())}>
              Send for re-verification
            </button>
            <button type="button" className="ph-btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="ph-btn" onClick={() => setOpen(true)}>
          Request re-verification
        </button>
      )}
    </>
  );
}
