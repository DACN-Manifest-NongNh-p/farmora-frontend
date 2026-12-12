// Coordinator pages. Each reads the stores the supplier and buyer areas write to, so a decision here
// reaches the other side (after it reloads, or straight away in another tab).
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { savePartner, setPartnerActive, useLogisticsPartners, VEHICLE_TYPES, type LogisticsPartner, type PartnerDraft } from "@/lib/logisticsDirectory";
import {
  ACCEPTANCE_LABEL,
  CASE_KIND_LABEL,
  isOverdue,
  netAmount,
  nextStep,
  resolveCase,
  stageOf,
  STAGES,
  useFulfilmentState,
  type Fulfilment,
  type SupportCase,
} from "@/lib/fulfilmentStore";
import { RULES } from "@/lib/site";
import { Facts, Field, PageHead, Pill, Tabs } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { MATCH_LABEL, MECHANISM_LABEL, SESSION_LABEL, SESSION_TYPE_LABEL, ZONES, zoneLabel } from "../Buyer/model/catalog";
import { formatDateTime, formatTime, slotsOn, todayIso } from "../Buyer/model/time";
import { MATCH_TONE } from "../Buyer/ui/tones";
import { useBuyerData } from "../Buyer/model/store";
import { useSupplierData } from "../Supplier/model/store";
import { COORDINATOR_NAME } from "./CoordinatorLayout";

// ── Overview ───────────────────────────────────────────────────────────────

// ── B0 / B0-Buyer verification: see verification/ ─────────────────────────

export { VerificationQueuePage } from "./verification/QueuePage";
export { CoordinatorHome } from "./verification/HomePage";
export { VerificationReviewPage } from "./verification/ReviewPage";

// ── B3.3 matching session monitor ──────────────────────────────────────────

export function SessionsPage() {
  const buyer = useBuyerData();
  const supplier = useSupplierData();
  const today = slotsOn(todayIso());
  const sessions = [...buyer.sessions].sort((a, b) => b.scheduled - a.scheduled);
  const results = [
    ...buyer.matches.map((item) => ({ code: item.code, session: item.sessionCode, buyer: "You (buyer demo)", supplier: item.supplier, crop: `${item.crop} ${item.variety}`, quantity: item.quantity, price: item.clearingPrice, status: item.status, deadline: item.deadline })),
    ...supplier.matches.map((item) => ({ code: item.code, session: item.sessionCode, buyer: item.buyer, supplier: "Supplier demo", crop: `${item.crop} ${item.variety}`, quantity: item.quantity, price: item.clearingPrice, status: item.status, deadline: item.deadline })),
  ];
  const book = buyer.book.filter((item) => item.remaining > 0);
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Order matching"
        title="Matching sessions"
        summary="Three sessions a day. The engine matches; you watch the book, the clearing prices and the results waiting for confirmation."
        help={`Orders placed before the cut-off join the session. Results must be confirmed by both sides within ${RULES.confirmationHours} h; expired or rejected kilograms return to the orders. The coordinator does not change results.`}
      />
      <section className="ph-card bf-sessions">
        <ol className="bf-sessions-day">
          {today.map((slot) => {
            const ran = buyer.sessions.find((item) => item.code === slot.code);
            return (
              <li key={slot.code} className={ran ? "is-done" : undefined}>
                <strong>
                  {SESSION_TYPE_LABEL[slot.type]} {formatTime(slot.scheduled)}
                </strong>
                <span>{ran ? SESSION_LABEL[ran.status] : `Cut-off ${formatTime(slot.cutoff)}`}</span>
              </li>
            );
          })}
        </ol>
      </section>
      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <h2>Results waiting or recent</h2>
            {results.length === 0 ? (
              <p className="ph-empty">No results yet.</p>
            ) : (
              <table className="at-table">
                <thead>
                  <tr>
                    <th>Result</th>
                    <th>Parties</th>
                    <th className="at-num">Quantity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((item) => (
                    <tr key={item.code}>
                      <td className="at-product">
                        <strong>{item.code}</strong>
                        <span>
                          {item.crop} · {perKg(item.price)} · {item.session}
                        </span>
                      </td>
                      <td className="at-plain">
                        {item.supplier} → {item.buyer}
                      </td>
                      <td className="at-num">{kg(item.quantity)}</td>
                      <td>
                        <Pill tone={MATCH_TONE[item.status]}>{MATCH_LABEL[item.status]}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="ph-card bf-section">
            <h2>Clearing prices</h2>
            {buyer.prices.length === 0 ? (
              <p className="ph-empty">None yet.</p>
            ) : (
              <table className="at-table">
                <tbody>
                  {[...buyer.prices]
                    .sort((a, b) => b.at - a.at)
                    .slice(0, 15)
                    .map((item, index) => (
                      <tr key={`${item.sessionCode}-${index}`}>
                        <td className="at-plain">
                          {item.crop}
                          {item.variety ? ` ${item.variety}` : ""} · Grade {item.grade} · {zoneLabel(item.zone)}
                        </td>
                        <td className="at-num">{perKg(item.price)}</td>
                        <td className="at-num">{kg(item.volume)}</td>
                        <td className="at-plain">{item.sessionCode}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>Order book</h2>
            <Facts
              items={[
                ["Buy orders open", String(book.filter((item) => item.side === "BUY").length)],
                ["Sell orders open", String(book.filter((item) => item.side === "SELL").length + supplier.sellOrders.filter((item) => ["OPEN", "PARTIALLY_FILLED"].includes(item.status)).length)],
              ]}
            />
            <h2>Sessions run</h2>
            <ul className="lc-items">
              {sessions.slice(0, 8).map((item) => (
                <li key={item.code}>
                  <strong>{item.code}</strong> · {SESSION_LABEL[item.status]}
                  {item.matchedQuantity !== undefined && <small> · {kg(item.matchedQuantity)} matched</small>}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}

// ── Transactions monitor (B4–B8) ───────────────────────────────────────────

export function TransactionsMonitorPage() {
  const { records } = useFulfilmentState();
  const [params, setParams] = useSearchParams();
  const all = Object.values(records).sort((a, b) => b.tx.createdAt - a.tx.createdAt);
  const selected = records[params.get("open") ?? ""] ?? all[0];
  return (
    <main className="ph-main bf-page">
      <PageHead eyebrow="Transactions" title="Transactions in fulfilment" summary={`${all.filter((record) => stageOf(record) !== "COMPLETED").length} in progress · ${all.length} in total`} help="Follow each transaction from term sheet to payment. You step in only through cases the sides raise." />
      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bo-panel">
            {all.length === 0 ? (
              <p className="ph-empty">No transactions yet.</p>
            ) : (
              <table className="at-table">
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th>Stage</th>
                    <th>Next</th>
                  </tr>
                </thead>
                <tbody>
                  {all.map((record) => (
                    <tr key={record.tx.code} className={selected?.tx.code === record.tx.code ? "is-selected" : undefined}>
                      <td>
                        <button type="button" className="ph-link-btn at-product" onClick={() => setParams({ open: record.tx.code }, { replace: true })}>
                          <strong>
                            {record.tx.code} · {kg(record.tx.quantity)} {record.tx.crop.toLowerCase()}
                          </strong>
                          <span>
                            {record.tx.supplier} → {record.tx.buyer} · {MECHANISM_LABEL[record.tx.mechanism]}
                          </span>
                        </button>
                      </td>
                      <td>
                        <Pill tone={stageOf(record) === "COMPLETED" ? "good" : "info"}>{STAGES.find((item) => item.id === stageOf(record))?.label}</Pill>
                      </td>
                      <td className="at-plain">{nextStep(record).text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="bf-col-side">{selected && <RecordPanel record={selected} />}</aside>
      </div>
    </main>
  );
}

function RecordPanel({ record }: { record: Fulfilment }) {
  const overdue = record.obligations.filter((item) => isOverdue(item));
  return (
    <section className="ph-card bf-sticky">
      <h2>{record.tx.code}</h2>
      <Facts
        items={[
          ["Parties", `${record.tx.supplier} → ${record.tx.buyer}`],
          ["Trade", `${kg(record.tx.quantity)} at ${perKg(record.tx.price)}`],
          ["Term sheet", `v${record.termSheet.version} · ${record.termSheet.status.toLowerCase().replace("_", " ")}`],
          ["Contract", record.contract ? `${record.contract.code} · ${record.contract.status.toLowerCase().replace("_", " ")}` : undefined],
          ["Transport", record.plan ? `${record.plan.carrierName} · ${record.plan.status.toLowerCase()}` : undefined],
          ["Shipment", record.shipment.status.toLowerCase()],
          ["Incidents", record.shipment.incidents.length ? record.shipment.incidents.map((item) => `${item.type.toLowerCase()} (${item.status.toLowerCase()})`).join(", ") : undefined],
          ["Acceptance", record.acceptance ? `${ACCEPTANCE_LABEL[record.acceptance.result]} · ${kg(record.acceptance.acceptedQty)}` : undefined],
          ["Settlement", record.settlement ? `${vnd(netAmount(record.settlement))} · ${record.settlement.status.toLowerCase().replace("_", " ")}` : undefined],
          ["Payments", record.obligations.length ? `${record.obligations.filter((item) => item.status === "PAID").length} of ${record.obligations.length} paid${overdue.length ? ` · ${overdue.length} overdue` : ""}` : undefined],
        ]}
      />
      <h2>History</h2>
      <ol className="lc-timeline">
        {[...record.history].reverse().slice(0, 12).map((entry, index) => (
          <li key={index}>
            <time>{formatDateTime(entry.at)}</time>
            <span>
              <strong>{entry.by.toLowerCase()}</strong> · {entry.action}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── Cases (B4, B6, B7, B8) ─────────────────────────────────────────────────

export function CasesPage() {
  const { cases, records } = useFulfilmentState();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "open") as "open" | "resolved";
  const rows = cases.filter((item) => (tab === "open" ? item.status === "OPEN" : item.status === "RESOLVED"));
  const current = cases.find((item) => item.id === params.get("open")) ?? rows[0];
  return (
    <main className="ph-main bf-page">
      <PageHead eyebrow="Cases" title="Help the two sides" summary={`${cases.filter((item) => item.status === "OPEN").length} open`} help="Cases come from a side asking for help with the contract, an escalated transport incident, a disputed acceptance or a disputed settlement. Your outcome is recorded on the transaction and both sides see it." />
      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bo-panel">
            <Tabs
              panel
              label="Cases"
              value={tab}
              onChange={(id) => setParams({ tab: id }, { replace: true })}
              tabs={[
                { id: "open", label: "Open", count: cases.filter((item) => item.status === "OPEN").length, alert: true },
                { id: "resolved", label: "Resolved" },
              ]}
            />
            {rows.length === 0 ? (
              <p className="ph-empty">No cases.</p>
            ) : (
              <table className="at-table">
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id} className={current?.id === item.id ? "is-selected" : undefined}>
                      <td>
                        <button type="button" className="ph-link-btn at-product" onClick={() => setParams({ tab, open: item.id }, { replace: true })}>
                          <strong>{item.title}</strong>
                          <span>
                            {item.id} · {item.txCode} · raised by the {item.openedBy.toLowerCase()}
                          </span>
                        </button>
                      </td>
                      <td>
                        <Pill tone={item.status === "OPEN" ? "warn" : "good"}>{CASE_KIND_LABEL[item.kind]}</Pill>
                      </td>
                      <td className="at-plain">{formatDateTime(item.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="bf-col-side">{current && <CasePanel key={current.id + current.status} item={current} record={records[current.txCode]} />}</aside>
      </div>
    </main>
  );
}

function CasePanel({ item, record }: { item: SupportCase; record?: Fulfilment }) {
  const [resolution, setResolution] = useState("");
  const [qty, setQty] = useState(record?.acceptance?.acceptedQty ?? 0);
  const [problem, setProblem] = useState<string | null>(null);
  const incident = item.ref ? record?.shipment.incidents.find((entry) => entry.id === item.ref) : undefined;
  return (
    <section className="ph-card bf-sticky">
      <h2>{item.title}</h2>
      <p className="ph-muted">
        {CASE_KIND_LABEL[item.kind]} · <Link to={`/coordinator/transactions?open=${item.txCode}`}>{item.txCode}</Link>
      </p>
      <Facts
        items={[
          ["Raised by", item.openedBy.toLowerCase()],
          ["When", formatDateTime(item.at)],
          ["What they say", item.detail],
          ["Incident", incident ? `${incident.type.toLowerCase()} · ${incident.severity.toLowerCase()} · evidence: ${incident.evidence.join(", ") || "none"}` : undefined],
          ["Acceptance", record?.acceptance ? `${kg(record.acceptance.deliveredQty)} delivered · ${kg(record.acceptance.acceptedQty)} accepted by the buyer · ${record.acceptance.discrepancies.map((d) => d.description).join("; ")} · supplier: ${record.acceptance.supplierNote ?? "—"}` : undefined],
          ["Settlement", record?.settlement ? `${vnd(netAmount(record.settlement))} (gross ${vnd(record.settlement.gross)})` : undefined],
          ["Outcome", item.resolution],
        ]}
      />
      {item.status === "OPEN" && (
        <div className="lc-form">
          {item.kind === "ACCEPTANCE" && record?.acceptance && (
            <Field label="Accepted quantity you set (kg)" hint={`Between 0 and ${kg(record.acceptance.deliveredQty)}`}>
              <input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            </Field>
          )}
          <Field label="Outcome (both sides see it)">
            <textarea rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} />
          </Field>
          {problem && <p className="bf-form-error">{problem}</p>}
          <div className="bf-actions">
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setProblem(resolveCase(item.id, resolution, item.kind === "ACCEPTANCE" ? { acceptedQty: qty } : {}))}>
              Resolve case
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// ── B5 logistics partner directory ─────────────────────────────────────────

const emptyPartner = (): PartnerDraft => ({ name: "", serviceZones: [], vehicleTypes: [], capacityTonnes: 0, contactName: "", phone: "", email: "", website: "", note: "", active: true });

export function LogisticsDirectoryPage() {
  const partners = useLogisticsPartners();
  const [editing, setEditing] = useState<{ id?: string; draft: PartnerDraft } | null>(null);
  const [zone, setZone] = useState("");
  const rows = useMemo(() => partners.filter((item) => !zone || item.serviceZones.includes(zone)), [partners, zone]);
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Logistics"
        title="Logistics partner directory"
        summary={`${partners.filter((item) => item.active).length} active carriers`}
        help="Suppliers and buyers pick a carrier from this list for their transportation plan and contact it themselves. Carriers have no Farmora account; Farmora does not book, price or dispatch them."
        actions={
          !editing ? (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setEditing({ draft: emptyPartner() })}>
              <Plus size={15} /> Add carrier
            </button>
          ) : undefined
        }
      />
      {editing && <PartnerForm id={editing.id} initial={editing.draft} onDone={() => setEditing(null)} />}
      <section className="ph-card bo-panel">
        <div className="bf-actions">
          <label>
            Zone{" "}
            <select value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="">All</option>
              {ZONES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
          </label>
        </div>
        <table className="at-table">
          <thead>
            <tr>
              <th>Carrier</th>
              <th>Zones</th>
              <th>Contact</th>
              <th>Status</th>
              <th aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td className="at-product">
                  <strong>{item.name}</strong>
                  <span>
                    {item.vehicleTypes.join(", ")} · up to {item.capacityTonnes} t{item.note ? ` · ${item.note}` : ""}
                  </span>
                </td>
                <td className="at-plain">{item.serviceZones.map(zoneLabel).join(", ")}</td>
                <td className="at-plain">
                  {item.contactName} · {item.phone}
                  {item.email ? ` · ${item.email}` : ""}
                </td>
                <td>
                  <Pill tone={item.active ? "good" : "muted"}>{item.active ? "Active" : "Inactive"}</Pill>
                  <small className="lc-block">
                    {item.updatedBy}, {formatDateTime(item.updatedAt)}
                  </small>
                </td>
                <td className="at-action">
                  <span className="lc-inline-actions">
                    <button type="button" className="ph-btn" onClick={() => setEditing({ id: item.id, draft: toDraft(item) })}>
                      Edit
                    </button>
                    <button type="button" className="ph-link-btn" onClick={() => setPartnerActive(item.id, !item.active, COORDINATOR_NAME)}>
                      {item.active ? "Deactivate" : "Activate"}
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

const toDraft = (partner: LogisticsPartner): PartnerDraft => {
  const draft: Partial<LogisticsPartner> = { ...partner };
  delete draft.id;
  delete draft.updatedAt;
  delete draft.updatedBy;
  return draft as PartnerDraft;
};

function PartnerForm({ id, initial, onDone }: { id?: string; initial: PartnerDraft; onDone: () => void }) {
  const [draft, setDraft] = useState<PartnerDraft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PartnerDraft>(key: K, value: PartnerDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const toggle = (key: "serviceZones" | "vehicleTypes", value: string) => set(key, draft[key].includes(value) ? draft[key].filter((item) => item !== value) : [...draft[key], value]);
  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = savePartner(draft, COORDINATOR_NAME, id);
        if (result) setErrors(result);
        else onDone();
      }}
    >
      <h2>{id ? `Edit ${initial.name}` : "Add a carrier"}</h2>
      <div className="bf-grid">
        <Field label="Name" error={errors.name}>
          <input value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Largest load (t)" error={errors.capacityTonnes}>
          <input type="number" min={0} value={draft.capacityTonnes || ""} onChange={(e) => set("capacityTonnes", Number(e.target.value))} />
        </Field>
        <Field label="Zones served" error={errors.serviceZones} wide group>
          <div className="bf-checks">
            {ZONES.map((item) => (
              <label key={item.code}>
                <input type="checkbox" checked={draft.serviceZones.includes(item.code)} onChange={() => toggle("serviceZones", item.code)} /> {item.label}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Vehicles" error={errors.vehicleTypes} wide group>
          <div className="bf-checks">
            {VEHICLE_TYPES.map((item) => (
              <label key={item}>
                <input type="checkbox" checked={draft.vehicleTypes.includes(item)} onChange={() => toggle("vehicleTypes", item)} /> {item}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Contact person">
          <input value={draft.contactName} onChange={(e) => set("contactName", e.target.value)} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <input value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input value={draft.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Website">
          <input value={draft.website ?? ""} onChange={(e) => set("website", e.target.value)} />
        </Field>
        <Field label="Note" wide>
          <input value={draft.note ?? ""} onChange={(e) => set("note", e.target.value)} />
        </Field>
      </div>
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          Save
        </button>
      </div>
    </form>
  );
}
