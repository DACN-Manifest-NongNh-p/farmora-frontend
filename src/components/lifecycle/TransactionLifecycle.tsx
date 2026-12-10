// What both sides see on a transaction after B3 (BRDs 4–8): term sheet → contract → transportation
// plan → shipment and incidents → delivery and acceptance → settlement → payment. The same component
// serves the buyer and the supplier; `side` decides which actions are offered. Farmora records each
// step; money and trucks move outside it.
import { useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, FileSignature, Flag, PackageCheck, Plus, Receipt, Trash2, Truck, Wallet } from "lucide-react";
import { useNow } from "@/components/orders/useNow";
import { useLogisticsPartners } from "@/lib/logisticsDirectory";
import { RULES } from "@/lib/site";
import {
  ACCEPTANCE_LABEL,
  agreeTerms,
  answerAcceptance,
  answerAdjustment,
  answerAmendment,
  answerPlan,
  CARRIER_SOURCE_LABEL,
  confirmPayment,
  confirmSettlement,
  COST_BY_LABEL,
  declarePayment,
  DELIVERY_METHOD_LABEL,
  DISCREPANCY_LABEL,
  disputeSettlement,
  escalateIncident,
  INCIDENT_LABEL,
  isOverdue,
  netAmount,
  nextStep,
  PLAN_LABEL,
  proposeAdjustment,
  proposeAmendment,
  proposePlan,
  raiseContractIssue,
  recordAcceptance,
  recordEvent,
  reportIncident,
  requestTermsRevision,
  resolveIncident,
  saveTerms,
  SHIPMENT_LABEL,
  signContract,
  stageOf,
  STAGES,
  submitTerms,
  TERM_SHEET_LABEL,
  useFulfilment,
  type AcceptanceDraft,
  type AcceptanceResult,
  type Actor,
  type CarrierSource,
  type DiscrepancyType,
  type Fulfilment,
  type IncidentType,
  type PlanDraft,
  type Side,
  type Terms,
} from "@/lib/fulfilmentStore";
import { Facts, Field, Pill, ReasonDialog, Steps, type Tone } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import "./TransactionLifecycle.css";

const kg = (value: number) => `${value.toLocaleString("en-GB")} kg`;
const vnd = (value: number) => `${Math.round(value).toLocaleString("en-GB")} ₫`;
const toInput = (ms: number) => new Date(ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const fromInput = (value: string) => (value ? new Date(value).getTime() : 0);

type Ask = { title: string; text: string; label: string; danger?: boolean; noReason?: boolean; run: (reason: string) => string | null };

export function TransactionLifecycle({ code, side }: { code: string; side: Side }) {
  const record = useFulfilment(code);
  const [ask, setAsk] = useState<Ask | null>(null);
  if (!record) return <p className="ph-empty">Preparing the term sheet…</p>;
  const stage = stageOf(record);
  const index = STAGES.findIndex((item) => item.id === stage);
  const step = nextStep(record);
  const mine = step.who === side;

  return (
    <div className="lc">
      <section className="ph-card bf-verify">
        <Steps steps={STAGES.map((item) => item.label)} current={stage === "COMPLETED" ? STAGES.length : index} />
        <p className={mine ? "lc-next lc-next--you" : "lc-next"} role="status">
          {stage === "COMPLETED" ? <CheckCircle2 size={16} aria-hidden="true" /> : <Flag size={16} aria-hidden="true" />}
          <span>
            <strong>{stage === "COMPLETED" ? "Completed" : mine ? "Your turn" : step.who === "COORDINATOR" ? "With the coordinator" : step.who ? `Waiting for the ${step.who.toLowerCase()}` : "Next"}:</strong> {step.text}
          </span>
        </p>
      </section>

      <TermSheetPanel record={record} side={side} setAsk={setAsk} />
      {record.contract && <ContractPanel record={record} side={side} setAsk={setAsk} />}
      {record.contract?.status === "ACTIVE" && <PlanPanel record={record} side={side} setAsk={setAsk} />}
      {record.plan?.status === "CONFIRMED" && <ShipmentPanel record={record} side={side} setAsk={setAsk} />}
      {record.shipment.status === "ARRIVED" && <AcceptancePanel record={record} side={side} setAsk={setAsk} />}
      {record.settlement && <SettlementPanel record={record} side={side} setAsk={setAsk} />}
      {record.obligations.length > 0 && <PaymentPanel record={record} side={side} setAsk={setAsk} />}
      <LifecycleHistory record={record} side={side} />

      <ReasonDialog
        open={!!ask}
        title={ask?.title ?? ""}
        text={ask?.text ?? ""}
        confirmLabel={ask?.label ?? "Confirm"}
        danger={ask?.danger}
        noReason={ask?.noReason}
        onClose={() => setAsk(null)}
        onConfirm={(reason) => {
          const error = ask?.run(reason);
          return error ? { reason: error, form: ask?.noReason ? error : "" } : null;
        }}
      />
    </div>
  );
}

type PanelProps = { record: Fulfilment; side: Side; setAsk: (ask: Ask) => void };

function Panel({ icon, title, brd, status, children }: { icon: ReactNode; title: string; brd: string; status?: ReactNode; children: ReactNode }) {
  return (
    <section className="ph-card bf-section lc-panel">
      <header className="lc-head">
        <h2>
          {icon} {title} <small>{brd}</small>
        </h2>
        {status}
      </header>
      {children}
    </section>
  );
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p className="bf-form-error" role="alert">
      <AlertTriangle size={15} aria-hidden="true" /> <span>{text}</span>
    </p>
  ) : null;
}

const tone = (value: string): Tone =>
  ["AGREED", "ACTIVE", "CONFIRMED", "ARRIVED", "PAID", "RESOLVED", "ACCEPTED"].includes(value)
    ? "good"
    : ["REVISION_REQUESTED", "DISPUTED", "ESCALATED", "OVERDUE", "REJECTED"].includes(value)
      ? "bad"
      : value === "DRAFT" || value === "PLANNED"
        ? "muted"
        : "info";

// ── B4 term sheet ──────────────────────────────────────────────────────────

function TermsView({ terms, record }: { terms: Terms; record: Fulfilment }) {
  return (
    <Facts
      items={[
        ["Quantity (locked)", kg(record.tx.quantity)],
        ["Price (locked)", `${record.tx.price.toLocaleString("en-GB")} ₫/kg · ${vnd(record.tx.quantity * record.tx.price)}`],
        ["Quality", terms.qualitySpec],
        ["Packaging", terms.packaging || "—"],
        ["Delivery", `${terms.deliveryLocation}, ${terms.deliveryFrom} → ${terms.deliveryTo}`],
        ["Delivery method", `${DELIVERY_METHOD_LABEL[terms.deliveryMethod]} · transport paid by ${COST_BY_LABEL[terms.transportCostBy].toLowerCase()}`],
        ["Acceptance", <ul key="c" className="lc-list">{terms.acceptanceCriteria.map((item) => <li key={item}>{item}</li>)}</ul>],
        ["Quantity tolerance", `${terms.tolerancePercent} %`],
        ["Payment", <ul key="p" className="lc-list">{terms.instalments.map((item) => <li key={item.label}>{item.label}: {item.percent} %, {item.dueDays} days after settlement</li>)}<li>Method: {terms.paymentMethod}</li></ul>],
        ["Penalties", terms.penalties || "—"],
        ["Disputes", terms.disputeResolution],
        ["Other terms", terms.otherTerms],
      ]}
    />
  );
}

function TermsForm({ record }: { record: Fulfilment }) {
  const [terms, setTerms] = useState<Terms>(record.termSheet.terms);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState("");
  const set = <K extends keyof Terms>(key: K, value: Terms[K]) => setTerms((current) => ({ ...current, [key]: value }));
  return (
    <form
      className="lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        setErrors(submitTerms(record.tx.code, terms) ?? {});
      }}
    >
      <p className="ph-muted">Quantity ({kg(record.tx.quantity)}) and price ({record.tx.price.toLocaleString("en-GB")} ₫/kg) come from the transaction and cannot change here.</p>
      <div className="bf-grid">
        <Field label="Quality specification" error={errors.qualitySpec} wide>
          <textarea rows={2} value={terms.qualitySpec} onChange={(e) => set("qualitySpec", e.target.value)} />
        </Field>
        <Field label="Packaging" error={errors.packaging} wide>
          <input value={terms.packaging} placeholder="e.g. plastic crates, 20 kg each, lined" onChange={(e) => set("packaging", e.target.value)} />
        </Field>
        <Field label="Delivery location" error={errors.deliveryLocation} wide>
          <input value={terms.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
        </Field>
        <Field label="Delivery from" error={errors.delivery}>
          <input type="date" value={terms.deliveryFrom} onChange={(e) => set("deliveryFrom", e.target.value)} />
        </Field>
        <Field label="Delivery to">
          <input type="date" value={terms.deliveryTo} onChange={(e) => set("deliveryTo", e.target.value)} />
        </Field>
        <Field label="Delivery method">
          <select value={terms.deliveryMethod} onChange={(e) => set("deliveryMethod", e.target.value as Terms["deliveryMethod"])}>
            {Object.entries(DELIVERY_METHOD_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Transport paid by">
          <select value={terms.transportCostBy} onChange={(e) => set("transportCostBy", e.target.value as Terms["transportCostBy"])}>
            {Object.entries(COST_BY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Acceptance criteria (one per line)" error={errors.acceptanceCriteria} wide>
          <textarea rows={4} value={terms.acceptanceCriteria.join("\n")} onChange={(e) => set("acceptanceCriteria", e.target.value.split("\n"))} />
        </Field>
        <Field label="Quantity tolerance (%)" error={errors.tolerancePercent} hint={`Platform default ${RULES.quantityTolerancePercent} %`}>
          <input type="number" min={0} max={20} value={terms.tolerancePercent} onChange={(e) => set("tolerancePercent", Number(e.target.value))} />
        </Field>
        <Field label="Payment method" error={errors.paymentMethod}>
          <input value={terms.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)} />
        </Field>
        <Field label="Payment instalments" error={errors.instalments} wide group>
          <div className="lc-rows">
            {terms.instalments.map((item, i) => (
              <div key={i} className="lc-row">
                <input aria-label="Instalment name" value={item.label} onChange={(e) => set("instalments", terms.instalments.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input aria-label="Share (%)" type="number" min={1} max={100} value={item.percent} onChange={(e) => set("instalments", terms.instalments.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) } : x)))} />
                <span>%</span>
                <input aria-label="Due days after settlement" type="number" min={0} value={item.dueDays} onChange={(e) => set("instalments", terms.instalments.map((x, j) => (j === i ? { ...x, dueDays: Number(e.target.value) } : x)))} />
                <span>days</span>
                {terms.instalments.length > 1 && (
                  <button type="button" className="ph-btn ph-btn--icon" aria-label="Remove instalment" onClick={() => set("instalments", terms.instalments.filter((_, j) => j !== i))}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="ph-link-btn" onClick={() => set("instalments", [...terms.instalments, { label: `Instalment ${terms.instalments.length + 1}`, percent: 0, dueDays: 14 }])}>
              <Plus size={14} /> Add instalment
            </button>
          </div>
        </Field>
        <Field label="Penalties" wide>
          <input value={terms.penalties} placeholder="e.g. 0.1 % of the value per day of late delivery" onChange={(e) => set("penalties", e.target.value)} />
        </Field>
        <Field label="Dispute resolution" error={errors.disputeResolution} wide>
          <input value={terms.disputeResolution} onChange={(e) => set("disputeResolution", e.target.value)} />
        </Field>
        <Field label="Other terms" wide>
          <textarea rows={2} value={terms.otherTerms} onChange={(e) => set("otherTerms", e.target.value)} />
        </Field>
      </div>
      <Problem text={errors.form ?? null} />
      <div className="bf-actions">
        {saved && <span className="ph-muted">{saved}</span>}
        <button type="button" className="ph-btn" onClick={() => setSaved(saveTerms(record.tx.code, terms, "SUPPLIER") ?? "Draft saved.")}>
          Save draft
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          Send to the buyer
        </button>
      </div>
    </form>
  );
}

function TermSheetPanel({ record, side, setAsk }: PanelProps) {
  const ts = record.termSheet;
  const [problem, setProblem] = useState<string | null>(null);
  const editing = side === "SUPPLIER" && (ts.status === "DRAFT" || ts.status === "REVISION_REQUESTED");
  return (
    <Panel icon={<FileSignature size={18} />} title={`Term sheet v${ts.version}`} brd="B4" status={<Pill tone={tone(ts.status)}>{TERM_SHEET_LABEL[ts.status]}</Pill>}>
      {ts.requestNote && ts.status === "REVISION_REQUESTED" && <p className="bf-callout bf-callout--warn">Buyer asked: “{ts.requestNote}”</p>}
      {editing ? <TermsForm key={ts.version} record={record} /> : ts.status === "AGREED" ? <details><summary>Agreed terms</summary><TermsView terms={ts.terms} record={record} /></details> : <TermsView terms={ts.terms} record={record} />}
      {side === "BUYER" && ts.status === "SUBMITTED" && (
        <div className="bf-actions">
          <button
            type="button"
            className="ph-btn"
            onClick={() => setAsk({ title: "Ask for changes", text: "The supplier revises the term sheet and sends it again.", label: "Send request", run: (note) => requestTermsRevision(record.tx.code, note) })}
          >
            Ask for changes
          </button>
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(agreeTerms(record.tx.code))}>
            Agree to the term sheet
          </button>
        </div>
      )}
      {side === "BUYER" && (ts.status === "DRAFT" || ts.status === "REVISION_REQUESTED") && <p className="ph-muted">The supplier is completing the term sheet.</p>}
      {side === "SUPPLIER" && ts.status === "SUBMITTED" && <p className="ph-muted">Sent. The buyer agrees or asks for changes.</p>}
      <Problem text={problem} />
      {ts.versions.length > 1 && (
        <details className="lc-versions">
          <summary>{ts.versions.length} versions</summary>
          <ol>{ts.versions.map((item, i) => <li key={i}><time>{formatDateTime(item.at)}</time> v{item.version} · {actorName(item.by, side)} · {item.note}</li>)}</ol>
        </details>
      )}
    </Panel>
  );
}

// ── B4 contract ────────────────────────────────────────────────────────────

function ContractPanel({ record, side, setAsk }: PanelProps) {
  const c = record.contract!;
  const [problem, setProblem] = useState<string | null>(null);
  const signedMine = side === "SUPPLIER" ? c.supplierSignedAt : c.buyerSignedAt;
  const pending = c.amendments.find((item) => item.status === "PROPOSED");
  return (
    <Panel icon={<FileSignature size={18} />} title={`Contract ${c.code} · v${c.version}`} brd="B4" status={<Pill tone={tone(c.status)}>{c.status === "ACTIVE" ? "Active" : "Waiting for confirmation"}</Pill>}>
      <Facts
        items={[
          ["Built from", `Term sheet v${record.termSheet.version} (agreed)`],
          ["Supplier confirmed", c.supplierSignedAt ? formatDateTime(c.supplierSignedAt) : "Not yet"],
          ["Buyer confirmed", c.buyerSignedAt ? formatDateTime(c.buyerSignedAt) : "Not yet"],
        ]}
      />
      {c.status === "PENDING_SIGNATURE" && !signedMine && (
        <div className="bf-actions">
          <span className="ph-muted">Confirming makes the contract binding once the other side confirms too ({RULES.contractSigningDays} days).</span>
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(signContract(record.tx.code, side))}>
            Confirm the contract
          </button>
        </div>
      )}
      {c.amendments.length > 0 && (
        <ul className="lc-items">
          {c.amendments.map((item) => (
            <li key={item.id}>
              <Pill tone={tone(item.status)}>{item.status.toLowerCase()}</Pill> <strong>{actorName(item.by, side)}</strong>: {item.description}
              {item.answer && <small> · {item.answer}</small>}
            </li>
          ))}
        </ul>
      )}
      <div className="bf-actions">
        {pending && pending.by !== side ? (
          <>
            <button type="button" className="ph-btn" onClick={() => setAsk({ title: "Reject the amendment", text: pending.description, label: "Reject", danger: true, run: (note) => answerAmendment(record.tx.code, pending.id, side, false, note) })}>
              Reject amendment
            </button>
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(answerAmendment(record.tx.code, pending.id, side, true))}>
              Accept amendment
            </button>
          </>
        ) : (
          c.status === "ACTIVE" &&
          !pending && (
            <button type="button" className="ph-btn" onClick={() => setAsk({ title: "Propose an amendment", text: "Describe the change. The other side accepts or rejects it; an accepted change raises the contract version.", label: "Propose", run: (text) => proposeAmendment(record.tx.code, side, text) })}>
              Propose an amendment
            </button>
          )
        )}
        <button type="button" className="ph-link-btn" onClick={() => setAsk({ title: "Ask the coordinator", text: "A Farmora coordinator looks at the contract problem and answers both sides.", label: "Send to coordinator", run: (text) => raiseContractIssue(record.tx.code, side, text) })}>
          Ask the coordinator
        </button>
      </div>
      <Problem text={problem} />
    </Panel>
  );
}

// ── B5 transportation plan ─────────────────────────────────────────────────

function PlanForm({ record, side, onDone }: { record: Fulfilment; side: Side; onDone?: () => void }) {
  const partners = useLogisticsPartners().filter((item) => item.active);
  const [draft, setDraft] = useState<PlanDraft>(() => {
    const start = Date.now() + 24 * 3_600_000;
    return record.plan
      ? { carrierSource: record.plan.carrierSource, carrierName: record.plan.carrierName, vehicle: record.plan.vehicle, driverContact: record.plan.driverContact, pickupLocation: record.plan.pickupLocation, pickupAt: record.plan.pickupAt, deliveryLocation: record.plan.deliveryLocation, etaAt: record.plan.etaAt, note: record.plan.note }
      : { carrierSource: side === "BUYER" ? "BUYER_PICKUP" : "DIRECTORY", carrierName: "", vehicle: "", driverContact: "", pickupLocation: side === "SUPPLIER" ? `${record.tx.supplier} packhouse` : "", pickupAt: start, deliveryLocation: record.termSheet.terms.deliveryLocation, etaAt: start + 8 * 3_600_000 };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const chosen = partners.find((item) => item.name === draft.carrierName);
  return (
    <form
      className="lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = proposePlan(record.tx.code, side, draft);
        setErrors(result ?? {});
        if (!result) onDone?.();
      }}
    >
      <div className="bf-grid">
        <Field label="Who carries the goods" wide>
          <select value={draft.carrierSource} onChange={(e) => setDraft({ ...draft, carrierSource: e.target.value as CarrierSource, carrierName: e.target.value === "DIRECTORY" ? "" : e.target.value === "OWN_VEHICLE" ? record.tx.supplier : record.tx.buyer })}>
            {Object.entries(CARRIER_SOURCE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {draft.carrierSource === "DIRECTORY" ? (
          <Field label="Carrier" error={errors.carrierName} wide hint={chosen ? `${chosen.contactName} · ${chosen.phone} · ${chosen.vehicleTypes.join(", ")} · up to ${chosen.capacityTonnes} t. Book it directly; Farmora does not dispatch carriers.` : "Listed by Farmora coordinators. You contact and book the carrier yourselves."}>
            <select value={draft.carrierName} onChange={(e) => set("carrierName", e.target.value)}>
              <option value="">Choose a carrier…</option>
              {partners.map((item) => <option key={item.id} value={item.name}>{item.name} · {item.serviceZones.join(", ")}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Carrier name" error={errors.carrierName} wide>
            <input value={draft.carrierName} onChange={(e) => set("carrierName", e.target.value)} />
          </Field>
        )}
        <Field label="Vehicle" error={errors.vehicle}>
          <input value={draft.vehicle} placeholder="Type and plate" onChange={(e) => set("vehicle", e.target.value)} />
        </Field>
        <Field label="Contact on the day" error={errors.driverContact}>
          <input value={draft.driverContact} placeholder="Name · phone" onChange={(e) => set("driverContact", e.target.value)} />
        </Field>
        <Field label="Pickup location" error={errors.pickupLocation}>
          <input value={draft.pickupLocation} onChange={(e) => set("pickupLocation", e.target.value)} />
        </Field>
        <Field label="Pickup time">
          <input type="datetime-local" value={toInput(draft.pickupAt)} onChange={(e) => set("pickupAt", fromInput(e.target.value))} />
        </Field>
        <Field label="Delivery location" error={errors.deliveryLocation}>
          <input value={draft.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
        </Field>
        <Field label="Expected arrival" error={errors.etaAt}>
          <input type="datetime-local" value={toInput(draft.etaAt)} onChange={(e) => set("etaAt", fromInput(e.target.value))} />
        </Field>
        <Field label="Note" wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <Problem text={errors.form ?? null} />
      <div className="bf-actions">
        <span className="ph-muted">The other side has {RULES.transportPlanConfirmHours} h to confirm.</span>
        <button type="submit" className="ph-btn ph-btn--primary">
          Propose the plan
        </button>
      </div>
    </form>
  );
}

function PlanPanel({ record, side, setAsk }: PanelProps) {
  const plan = record.plan;
  const [problem, setProblem] = useState<string | null>(null);
  const canPropose = !plan || (plan.status === "REVISION_REQUESTED" && plan.proposedBy === side);
  return (
    <Panel icon={<Truck size={18} />} title={plan ? `Transportation plan v${plan.version}` : "Transportation plan"} brd="B5" status={plan && <Pill tone={tone(plan.status)}>{PLAN_LABEL[plan.status]}</Pill>}>
      {plan?.requestNote && plan.status === "REVISION_REQUESTED" && <p className="bf-callout bf-callout--warn">{actorName(plan.proposedBy === "BUYER" ? "SUPPLIER" : "BUYER", side)} asked: “{plan.requestNote}”</p>}
      {plan && !canPropose && (
        <Facts
          items={[
            ["Proposed by", actorName(plan.proposedBy, side)],
            ["Carrier", `${plan.carrierName} (${CARRIER_SOURCE_LABEL[plan.carrierSource].toLowerCase()})`],
            ["Vehicle", plan.vehicle],
            ["Contact", plan.driverContact],
            ["Pickup", `${plan.pickupLocation}, ${formatDateTime(plan.pickupAt)}`],
            ["Delivery", `${plan.deliveryLocation}, expected ${formatDateTime(plan.etaAt)}`],
            ["Note", plan.note],
          ]}
        />
      )}
      {canPropose && (
        <>
          {!plan && <p className="ph-muted">Either side proposes how the goods travel; the other confirms. Choose a carrier from the directory, the supplier's own vehicle, or buyer pickup.</p>}
          <PlanForm key={plan?.version ?? 0} record={record} side={side} />
        </>
      )}
      {plan?.status === "PROPOSED" && plan.proposedBy !== side && (
        <div className="bf-actions">
          <button type="button" className="ph-btn" onClick={() => setAsk({ title: "Ask for changes", text: "Say what should change in the plan.", label: "Send", run: (note) => answerPlan(record.tx.code, side, false, note) })}>
            Ask for changes
          </button>
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(answerPlan(record.tx.code, side, true))}>
            Confirm the plan
          </button>
        </div>
      )}
      {plan?.status === "PROPOSED" && plan.proposedBy === side && <p className="ph-muted">Waiting for the other side to confirm.</p>}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B6 tracking and incidents ──────────────────────────────────────────────

function ShipmentPanel({ record, side, setAsk }: PanelProps) {
  const s = record.shipment;
  const [problem, setProblem] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [incident, setIncident] = useState<{ type: IncidentType; severity: "LOW" | "MEDIUM" | "HIGH"; description: string; evidence: string }>({ type: "DELAY", severity: "MEDIUM", description: "", evidence: "" });
  const now = useNow(30_000);
  const late = s.status === "DEPARTED" && record.plan && now > record.plan.etaAt;
  return (
    <Panel icon={<Truck size={18} />} title="Shipment" brd="B6" status={<Pill tone={late ? "bad" : tone(s.status)}>{late ? "Past expected arrival" : SHIPMENT_LABEL[s.status]}</Pill>}>
      <p className="ph-muted">Updates are entered by the two sides; Farmora does not track vehicles.</p>
      {s.events.length > 0 && (
        <ol className="lc-timeline">
          {s.events.map((item) => (
            <li key={item.id} className={`lc-ev lc-ev--${item.kind.toLowerCase()}`}>
              <time>{formatDateTime(item.at)}</time>
              <span>
                <strong>{actorName(item.by, side)}</strong> · {item.note}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="bf-actions">
        {side === "SUPPLIER" && s.status === "PLANNED" && (
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(recordEvent(record.tx.code, side, "DEPARTED", "Loaded and departed"))}>
            Record departure
          </button>
        )}
        {s.status === "DEPARTED" && (
          <>
            <button type="button" className="ph-btn" onClick={() => setAsk({ title: "Progress update", text: "Where is the shipment? Both sides see it.", label: "Add update", run: (note) => recordEvent(record.tx.code, side, "CHECKPOINT", note) })}>
              Add update
            </button>
            {side === "BUYER" && (
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(recordEvent(record.tx.code, side, "ARRIVED", "Arrived at the delivery point"))}>
                Record arrival
              </button>
            )}
          </>
        )}
        {s.status !== "ARRIVED" && (
          <button type="button" className="ph-btn" onClick={() => setReporting(!reporting)}>
            <AlertTriangle size={14} /> Report an incident
          </button>
        )}
      </div>
      {reporting && (
        <form
          className="lc-form lc-inset"
          onSubmit={(event) => {
            event.preventDefault();
            const error = reportIncident(record.tx.code, side, { type: incident.type, severity: incident.severity, description: incident.description, evidence: incident.evidence ? [incident.evidence] : [] });
            setProblem(error);
            if (!error) {
              setReporting(false);
              setIncident({ type: "DELAY", severity: "MEDIUM", description: "", evidence: "" });
            }
          }}
        >
          <div className="bf-grid">
            <Field label="Type">
              <select value={incident.type} onChange={(e) => setIncident({ ...incident, type: e.target.value as IncidentType })}>
                {Object.entries(INCIDENT_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label="Severity">
              <select value={incident.severity} onChange={(e) => setIncident({ ...incident, severity: e.target.value as "LOW" })}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </Field>
            <Field label="What happened" wide>
              <textarea rows={2} value={incident.description} onChange={(e) => setIncident({ ...incident, description: e.target.value })} />
            </Field>
            <Field label="Evidence file (name)" hint={`Photos or documents, up to ${RULES.maxEvidenceFileSizeMb} MB each`} wide>
              <input type="file" onChange={(e) => setIncident({ ...incident, evidence: e.target.files?.[0]?.name ?? "" })} />
            </Field>
          </div>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => setReporting(false)}>
              Cancel
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              Report
            </button>
          </div>
        </form>
      )}
      {s.incidents.length > 0 && (
        <ul className="lc-items">
          {s.incidents.map((item) => (
            <li key={item.id}>
              <Pill tone={tone(item.status)}>{item.status.toLowerCase()}</Pill> <strong>{INCIDENT_LABEL[item.type]}</strong> ({item.severity.toLowerCase()}) · {actorName(item.by, side)}, {formatDateTime(item.at)}
              <p>{item.description}</p>
              {item.evidence.length > 0 && <small>Evidence: {item.evidence.join(", ")}</small>}
              {item.resolution && <small> · Outcome: {item.resolution}</small>}
              {item.status === "OPEN" && (
                <span className="lc-inline-actions">
                  <button type="button" className="ph-link-btn" onClick={() => setAsk({ title: "Mark as handled", text: "How was it handled?", label: "Resolve", run: (note) => resolveIncident(record.tx.code, item.id, side, note) })}>
                    Mark handled
                  </button>
                  <button type="button" className="ph-link-btn" onClick={() => setProblem(escalateIncident(record.tx.code, item.id, side))}>
                    Escalate to coordinator
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B7 delivery and acceptance ─────────────────────────────────────────────

function AcceptanceForm({ record }: { record: Fulfilment }) {
  const criteria = record.termSheet.terms.acceptanceCriteria.filter((item) => item.trim());
  const [draft, setDraft] = useState<AcceptanceDraft>({ deliveredQty: record.tx.quantity, checks: criteria.map((criterion) => ({ criterion, passed: true })), result: "ACCEPTED", acceptedQty: record.tx.quantity, discrepancies: [], evidence: [], note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AcceptanceDraft>(key: K, value: AcceptanceDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  return (
    <form
      className="lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        setErrors(recordAcceptance(record.tx.code, draft) ?? {});
      }}
    >
      <p className="ph-muted">Check the goods against the contract's acceptance criteria within {RULES.acceptanceWindowHours} h of arrival. Tolerance: {record.termSheet.terms.tolerancePercent} % ({kg(Math.floor((record.termSheet.terms.tolerancePercent / 100) * record.tx.quantity))}).</p>
      <div className="bf-grid">
        <Field label="Quantity delivered (kg)" error={errors.deliveredQty}>
          <input type="number" min={0} value={draft.deliveredQty} onChange={(e) => set("deliveredQty", Number(e.target.value))} />
        </Field>
        <Field label="Result" error={errors.result}>
          <select
            value={draft.result}
            onChange={(e) => {
              const result = e.target.value as AcceptanceResult;
              setDraft({ ...draft, result, acceptedQty: result === "ACCEPTED" ? draft.deliveredQty : result === "REJECTED" ? 0 : draft.acceptedQty });
            }}
          >
            {Object.entries(ACCEPTANCE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Quantity accepted (kg)" error={errors.acceptedQty}>
          <input type="number" min={0} value={draft.acceptedQty} disabled={draft.result !== "PARTIALLY_ACCEPTED"} onChange={(e) => set("acceptedQty", Number(e.target.value))} />
        </Field>
        <Field label="Acceptance criteria" wide group>
          <div className="bf-checks">
            {draft.checks.map((item, i) => (
              <label key={item.criterion}>
                <input type="checkbox" checked={item.passed} onChange={(e) => set("checks", draft.checks.map((x, j) => (j === i ? { ...x, passed: e.target.checked } : x)))} /> {item.criterion}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Discrepancies" error={errors.discrepancies} wide group>
          <div className="lc-rows">
            {draft.discrepancies.map((item, i) => (
              <div key={i} className="lc-row">
                <select aria-label="Type" value={item.type} onChange={(e) => set("discrepancies", draft.discrepancies.map((x, j) => (j === i ? { ...x, type: e.target.value as DiscrepancyType } : x)))}>
                  {Object.entries(DISCREPANCY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <input aria-label="Quantity (kg)" type="number" min={0} value={item.quantity} onChange={(e) => set("discrepancies", draft.discrepancies.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} />
                <span>kg</span>
                <input aria-label="Description" value={item.description} placeholder="What is wrong" onChange={(e) => set("discrepancies", draft.discrepancies.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <button type="button" className="ph-btn ph-btn--icon" aria-label="Remove" onClick={() => set("discrepancies", draft.discrepancies.filter((_, j) => j !== i))}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button type="button" className="ph-link-btn" onClick={() => set("discrepancies", [...draft.discrepancies, { type: "SHORTAGE", quantity: 0, description: "" }])}>
              <Plus size={14} /> Add discrepancy
            </button>
          </div>
        </Field>
        <Field label="Evidence" error={errors.evidence} hint={draft.evidence.length ? draft.evidence.join(", ") : `Photos, signed delivery note; up to ${RULES.maxEvidenceFileSizeMb} MB each`} wide>
          <input type="file" multiple onChange={(e) => set("evidence", [...draft.evidence, ...Array.from(e.target.files ?? []).map((file) => file.name)])} />
        </Field>
        <Field label="Note" wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <Problem text={errors.form ?? null} />
      <div className="bf-actions">
        <button type="submit" className="ph-btn ph-btn--primary">
          Record acceptance
        </button>
      </div>
    </form>
  );
}

function AcceptancePanel({ record, side, setAsk }: PanelProps) {
  const a = record.acceptance;
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Panel icon={<PackageCheck size={18} />} title="Delivery and acceptance" brd="B7" status={a && <Pill tone={tone(a.status === "RECORDED" ? "SUBMITTED" : a.status)}>{a.status === "RECORDED" ? "Waiting for the supplier" : a.status === "AGREED" ? "Agreed" : a.status === "DISPUTED" ? "Disputed" : "Resolved by coordinator"}</Pill>}>
      {!a && side === "BUYER" && <AcceptanceForm record={record} />}
      {!a && side === "SUPPLIER" && <p className="ph-muted">The goods have arrived. The buyer checks them and records the result.</p>}
      {a && (
        <>
          <Facts
            items={[
              ["Received", formatDateTime(a.receivedAt)],
              ["Delivered", kg(a.deliveredQty)],
              ["Result", `${ACCEPTANCE_LABEL[a.result]} · ${kg(a.acceptedQty)} accepted`],
              ["Criteria", <ul key="c" className="lc-list">{a.checks.map((item) => <li key={item.criterion} className={item.passed ? undefined : "lc-fail"}>{item.passed ? "✓" : "✗"} {item.criterion}</li>)}</ul>],
              ["Discrepancies", a.discrepancies.length ? <ul key="d" className="lc-list">{a.discrepancies.map((item, i) => <li key={i}>{DISCREPANCY_LABEL[item.type]}: {kg(item.quantity)} · {item.description}</li>)}</ul> : "None"],
              ["Evidence", a.evidence.join(", ")],
              ["Buyer's note", a.note],
              ["Supplier's answer", a.supplierNote],
              ["Coordinator's decision", a.resolution],
            ]}
          />
          {side === "SUPPLIER" && a.status === "RECORDED" && (
            <div className="bf-actions">
              <span className="ph-muted">Answer within {RULES.discrepancyResponseHours} h.</span>
              <button type="button" className="ph-btn" onClick={() => setAsk({ title: "Dispute the result", text: "A coordinator reviews both sides' evidence and sets the accepted quantity.", label: "Dispute", danger: true, run: (note) => answerAcceptance(record.tx.code, false, note) })}>
                Dispute
              </button>
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(answerAcceptance(record.tx.code, true))}>
                Agree with the result
              </button>
            </div>
          )}
        </>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B8 settlement ──────────────────────────────────────────────────────────

function SettlementPanel({ record, side, setAsk }: PanelProps) {
  const s = record.settlement!;
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [adj, setAdj] = useState<{ kind: "DEDUCTION" | "ADDITION"; amount: number; reason: string }>({ kind: "DEDUCTION", amount: 0, reason: "" });
  const mineConfirmed = side === "BUYER" ? s.buyerConfirmedAt : s.supplierConfirmedAt;
  return (
    <Panel icon={<Receipt size={18} />} title="Settlement" brd="B8" status={<Pill tone={tone(s.status)}>{s.status === "PENDING_CONFIRMATION" ? "Waiting for confirmation" : s.status === "CONFIRMED" ? "Confirmed" : "Disputed"}</Pill>}>
      <table className="at-table lc-money">
        <tbody>
          <tr>
            <td>
              {kg(s.acceptedQty)} accepted × {s.unitPrice.toLocaleString("en-GB")} ₫/kg
            </td>
            <td className="at-num">{vnd(s.gross)}</td>
          </tr>
          {s.adjustments.map((item) => (
            <tr key={item.id} className={item.status === "REJECTED" ? "lc-struck" : undefined}>
              <td>
                {item.kind === "DEDUCTION" ? "Deduction" : "Addition"}: {item.reason} <small>({actorName(item.by, side)}, {item.status.toLowerCase()})</small>
                {item.status === "PROPOSED" && item.by !== side && (
                  <span className="lc-inline-actions">
                    <button type="button" className="ph-link-btn" onClick={() => setProblem(answerAdjustment(record.tx.code, item.id, side, true))}>
                      Accept
                    </button>
                    <button type="button" className="ph-link-btn" onClick={() => setProblem(answerAdjustment(record.tx.code, item.id, side, false))}>
                      Reject
                    </button>
                  </span>
                )}
              </td>
              <td className="at-num">
                {item.kind === "DEDUCTION" ? "−" : "+"}
                {vnd(item.amount)}
              </td>
            </tr>
          ))}
          <tr className="lc-total">
            <td>
              <strong>Amount due</strong>
            </td>
            <td className="at-num">
              <strong>{vnd(netAmount(s))}</strong>
            </td>
          </tr>
        </tbody>
      </table>
      <Facts
        items={[
          ["Buyer confirmed", s.buyerConfirmedAt ? formatDateTime(s.buyerConfirmedAt) : "Not yet"],
          ["Supplier confirmed", s.supplierConfirmedAt ? formatDateTime(s.supplierConfirmedAt) : "Not yet"],
        ]}
      />
      {s.status === "PENDING_CONFIRMATION" && (
        <>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => setAdding(!adding)}>
              <Plus size={14} /> Propose an adjustment
            </button>
            <button type="button" className="ph-btn" onClick={() => setAsk({ title: "Dispute the settlement", text: "A coordinator reviews the amount with both sides.", label: "Dispute", danger: true, run: (note) => disputeSettlement(record.tx.code, side, note) })}>
              Dispute
            </button>
            {!mineConfirmed && (
              <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(confirmSettlement(record.tx.code, side))}>
                Confirm {vnd(netAmount(s))}
              </button>
            )}
          </div>
          {adding && (
            <form
              className="lc-form lc-inset"
              onSubmit={(event) => {
                event.preventDefault();
                const error = proposeAdjustment(record.tx.code, side, adj);
                setProblem(error);
                if (!error) {
                  setAdding(false);
                  setAdj({ kind: "DEDUCTION", amount: 0, reason: "" });
                }
              }}
            >
              <div className="bf-grid">
                <Field label="Kind">
                  <select value={adj.kind} onChange={(e) => setAdj({ ...adj, kind: e.target.value as "DEDUCTION" })}>
                    <option value="DEDUCTION">Deduction</option>
                    <option value="ADDITION">Addition</option>
                  </select>
                </Field>
                <Field label="Amount (₫)">
                  <input type="number" min={0} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: Number(e.target.value) })} />
                </Field>
                <Field label="Reason (e.g. penalty clause, extra packaging)" wide>
                  <input value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
                </Field>
              </div>
              <div className="bf-actions">
                <button type="submit" className="ph-btn ph-btn--primary">
                  Propose
                </button>
              </div>
            </form>
          )}
          <p className="ph-muted">Both sides confirm within {RULES.settlementConfirmHours} h. A new adjustment clears earlier confirmations.</p>
        </>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── B8 payment ─────────────────────────────────────────────────────────────

function PaymentPanel({ record, side, setAsk }: PanelProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const [declaring, setDeclaring] = useState<string | null>(null);
  const [form, setForm] = useState(() => ({ reference: "", evidence: "", paidAt: toInput(Date.now()) }));
  const now = useNow(60_000);
  const paid = record.obligations.filter((item) => item.status === "PAID").reduce((sum, item) => sum + item.amount, 0);
  const total = record.obligations.reduce((sum, item) => sum + item.amount, 0);
  return (
    <Panel icon={<Wallet size={18} />} title="Payment" brd="B8" status={<Pill tone={paid === total ? "good" : "info"}>{vnd(paid)} of {vnd(total)} paid</Pill>}>
      <p className="ph-muted">The buyer pays outside Farmora and declares each payment; the supplier confirms receipt. Reminders go out {RULES.paymentReminderDays} days before each due date.</p>
      <table className="at-table">
        <thead>
          <tr>
            <th>Obligation</th>
            <th>Due</th>
            <th className="at-num">Amount</th>
            <th>Status</th>
            <th aria-label="Action" />
          </tr>
        </thead>
        <tbody>
          {record.obligations.map((item) => {
            const overdue = isOverdue(item, now);
            return (
              <tr key={item.id}>
                <td>
                  <strong>{item.label}</strong>
                  {item.declaration && (
                    <small className="lc-block">
                      Declared {formatDateTime(item.declaration.paidAt)} · ref {item.declaration.reference} · {item.declaration.evidence}
                    </small>
                  )}
                </td>
                <td>{formatDateTime(item.dueAt)}</td>
                <td className="at-num">{vnd(item.amount)}</td>
                <td>
                  <Pill tone={overdue ? "bad" : tone(item.status)}>{overdue ? "Overdue" : item.status === "PENDING" ? "To pay" : item.status === "DECLARED" ? "Declared" : "Paid"}</Pill>
                </td>
                <td className="at-action">
                  {side === "BUYER" && item.status === "PENDING" && (
                    <button type="button" className="ph-btn ph-btn--primary" onClick={() => setDeclaring(declaring === item.id ? null : item.id)}>
                      Declare payment
                    </button>
                  )}
                  {side === "SUPPLIER" && item.status === "DECLARED" && (
                    <span className="lc-inline-actions">
                      <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(confirmPayment(record.tx.code, item.id, true))}>
                        Confirm received
                      </button>
                      <button type="button" className="ph-link-btn" onClick={() => setAsk({ title: "Payment not received", text: "Tell the buyer what does not match; they declare again.", label: "Send", danger: true, run: (note) => confirmPayment(record.tx.code, item.id, false, note) })}>
                        Not received
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {declaring && (
        <form
          className="lc-form lc-inset"
          onSubmit={(event) => {
            event.preventDefault();
            const item = record.obligations.find((entry) => entry.id === declaring)!;
            const error = declarePayment(record.tx.code, declaring, { amount: item.amount, paidAt: fromInput(form.paidAt), reference: form.reference, evidence: form.evidence });
            setProblem(error);
            if (!error) {
              setDeclaring(null);
              setForm({ reference: "", evidence: "", paidAt: toInput(Date.now()) });
            }
          }}
        >
          <div className="bf-grid">
            <Field label="Paid on">
              <input type="datetime-local" value={form.paidAt} onChange={(e) => setForm({ ...form, paidAt: e.target.value })} />
            </Field>
            <Field label="Bank reference">
              <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
            </Field>
            <Field label="Transfer slip" hint={form.evidence || undefined} wide>
              <input type="file" onChange={(e) => setForm({ ...form, evidence: e.target.files?.[0]?.name ?? "" })} />
            </Field>
          </div>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => setDeclaring(null)}>
              Cancel
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              Declare {vnd(record.obligations.find((entry) => entry.id === declaring)?.amount ?? 0)}
            </button>
          </div>
        </form>
      )}
      <Problem text={problem} />
    </Panel>
  );
}

// ── history ────────────────────────────────────────────────────────────────

function actorName(by: Actor, side: Side) {
  if (by === side) return "You";
  return { BUYER: "Buyer", SUPPLIER: "Supplier", COORDINATOR: "Coordinator", SYSTEM: "Farmora" }[by];
}

function LifecycleHistory({ record, side }: { record: Fulfilment; side: Side }) {
  return (
    <section className="ph-card bf-history" aria-label="Transaction history">
      <h2>History</h2>
      <ol>
        {[...record.history].reverse().map((entry, index) => (
          <li key={`${entry.at}-${index}`}>
            <time>{formatDateTime(entry.at)}</time>
            <span>
              <strong>{actorName(entry.by, side)}</strong> · {entry.action}
              {entry.note && <small>{entry.note}</small>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
