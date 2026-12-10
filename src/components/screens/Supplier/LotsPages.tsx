// B2: supply lots. A lot comes from a production plan, carries its quality, evidence and delivery
// terms, and once published is what every mechanism sells from. One counter per lot:
// available = total − reserved (auctions, sell orders, results waiting) − in transactions.
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Gavel, ListOrdered, PackagePlus, Upload } from "lucide-react";
import { Facts, Field, PageHead, Pill, ReasonDialog, Tabs } from "../Buyer/ui/parts";
import { kg, perKg } from "../Buyer/ui/format";
import { GRADES } from "../Buyer/model/catalog";
import { formatDate, formatDateTime } from "../Buyer/model/time";
import {
  addEvidence,
  cancelLot,
  DELIVERY_METHODS,
  emptyLot,
  lotAvailable,
  lotTradable,
  overCapacity,
  publishLot,
  QUALITY_ATTRIBUTES,
  saveLotDraft,
  STANDARDS,
  toKg,
  updateLot,
  useSupplierData,
  validateLot,
  type LotDraft,
} from "./model/store";
import type { Evidence, SupplyLot } from "./model/types";
import { FormProblem, SellingGate } from "./ui";
import { fileName, LOT_LABEL, LOT_TONE } from "./labels";

type Filter = "all" | "live" | "DRAFT" | "closed";

export function LotsPage() {
  const data = useSupplierData();
  const [params, setParams] = useSearchParams();
  const filter = (params.get("tab") ?? "all") as Filter;
  const live = (lot: SupplyLot) => ["PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED", "IN_TRANSACTION"].includes(lot.status);
  const rows = data.lots.filter((lot) => filter === "all" || (filter === "live" ? live(lot) : filter === "DRAFT" ? lot.status === "DRAFT" : !live(lot) && lot.status !== "DRAFT"));
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Supply lots"
        title="Your supply lots"
        summary={`${data.lots.filter(live).length} on the market · ${data.lots.filter((lot) => lot.status === "DRAFT").length} drafts`}
        help="Create a lot from a production plan, describe its quality with evidence, set delivery terms and publish it. Buyers see published lots; you sell from them through sell orders, proposals to demands, or auctions."
        actions={
          <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
            <PackagePlus size={15} /> New lot
          </Link>
        }
      />
      <section className="ph-card bo-panel">
        <Tabs
          panel
          label="Lot status"
          value={filter}
          onChange={(id) => setParams(id === "all" ? {} : { tab: id }, { replace: true })}
          tabs={[
            { id: "all", label: "All", count: data.lots.length },
            { id: "live", label: "On the market", count: data.lots.filter(live).length },
            { id: "DRAFT", label: "Drafts", count: data.lots.filter((lot) => lot.status === "DRAFT").length, alert: true },
            { id: "closed", label: "Closed" },
          ]}
        />
        {rows.length === 0 ? (
          <p className="ph-empty">No lots here.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Lot</th>
                  <th>Plan</th>
                  <th>Available</th>
                  <th className="at-num">Free</th>
                  <th className="at-num">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((lot) => (
                  <tr key={lot.code}>
                    <td>
                      <Link to={`/supplier/lots/${lot.code}`} className="at-product">
                        <strong>{lot.code}</strong>
                        <span>
                          {lot.crop} · {lot.variety} · Grade {lot.grade}
                          {lot.askingPrice ? ` · ${perKg(lot.askingPrice)}` : ""}
                        </span>
                      </Link>
                    </td>
                    <td className="at-plain">{lot.planCode}</td>
                    <td className="at-plain">
                      {formatDate(lot.availableFrom, false)} – {formatDate(lot.availableUntil, false)}
                    </td>
                    <td className="at-num">{lot.status === "DRAFT" ? "—" : kg(lotAvailable(lot))}</td>
                    <td className="at-num">{kg(lot.total)}</td>
                    <td>
                      <Pill tone={LOT_TONE[lot.status]}>{LOT_LABEL[lot.status]}</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

const EVIDENCE_TYPES: { value: Evidence["type"]; label: string }[] = [
  { value: "PRODUCE_PHOTO", label: "Photo of the produce" },
  { value: "HARVEST_VIDEO", label: "Harvest video" },
  { value: "LAB_RESULT", label: "Lab result" },
  { value: "CERTIFICATE", label: "Certificate" },
  { value: "OTHER", label: "Other" },
];

export function LotFormPage() {
  const data = useSupplierData();
  const navigate = useNavigate();
  const { code } = useParams();
  const [params] = useSearchParams();
  const existing = code ? data.lots.find((lot) => lot.code === code && lot.status === "DRAFT") : undefined;
  const plans = data.plans.filter((plan) => data.areas.find((area) => area.code === plan.areaCode)?.status === "VERIFIED");
  const [draft, setDraft] = useState<LotDraft>(() => (existing ? { ...existing } : emptyLot(params.get("plan") ?? plans[0]?.code ?? "")));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [evidenceType, setEvidenceType] = useState<Evidence["type"]>("PRODUCE_PHOTO");
  const set = <K extends keyof LotDraft>(key: K, value: LotDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const plan = data.plans.find((item) => item.code === draft.planCode);
  const over = overCapacity(draft, code);

  const save = (andOpen: boolean) => {
    const result = saveLotDraft(draft, existing?.code);
    if (!result.ok) return setErrors(result.errors);
    setErrors({});
    if (andOpen) navigate(`/supplier/lots/${result.value}`);
    return result.value;
  };

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> Supply lots
      </Link>
      <PageHead eyebrow={existing ? `Draft ${existing.code}` : "New supply lot"} title={plan ? `${plan.crop} · ${plan.variety}` : "Choose a production plan"} summary="Save as a draft any time; publishing checks every field." />
      {plans.length === 0 && (
        <p className="bf-gate">
          Create a production plan on a verified area first. <Link to="/supplier/plans">Production plans</Link>
        </p>
      )}
      <form
        className="lc-form"
        onSubmit={(event) => {
          event.preventDefault();
          const errs = validateLot(draft);
          if (Object.keys(errs).length) return setErrors(errs);
          save(true);
        }}
      >
        <section className="ph-card bf-form-section">
          <h2>1. Basics</h2>
          <div className="bf-grid">
            <Field label="Production plan" error={errors.planCode}>
              <select value={draft.planCode} onChange={(e) => set("planCode", e.target.value)}>
                <option value="">Choose…</option>
                {plans.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.crop} {item.variety} · {item.areaCode}</option>)}
              </select>
            </Field>
            <Field label="Lot name (optional)">
              <input value={draft.name ?? ""} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Description" error={errors.description} wide>
              <textarea rows={2} value={draft.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <Field label="Grade">
              <select value={draft.grade} onChange={(e) => set("grade", e.target.value as LotDraft["grade"])}>
                {GRADES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Quantity (kg)" error={errors.total} hint={plan ? `Plan expects ${kg(toKg(plan))}` : undefined}>
              <input type="number" min={0} value={draft.total || ""} onChange={(e) => set("total", Number(e.target.value))} />
            </Field>
            <Field label="Harvested on" error={errors.harvest} hint="Or the expected date if not harvested yet">
              <input type="date" value={draft.harvestDate ?? ""} onChange={(e) => set("harvestDate", e.target.value || undefined)} />
            </Field>
            <Field label="Expected harvest">
              <input type="date" value={draft.expectedHarvestDate ?? ""} onChange={(e) => set("expectedHarvestDate", e.target.value || undefined)} />
            </Field>
            <Field label="Available from" error={errors.availableFrom}>
              <input type="date" value={draft.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} />
            </Field>
            <Field label="Sell by">
              <input type="date" value={draft.availableUntil} onChange={(e) => set("availableUntil", e.target.value)} />
            </Field>
            <Field label="Minimum order (kg, optional)" error={errors.moq}>
              <input type="number" min={0} value={draft.moq ?? ""} onChange={(e) => set("moq", e.target.value ? Number(e.target.value) : undefined)} />
            </Field>
            <Field label="Partial orders" group>
              <label className="bf-checks">
                <input type="checkbox" checked={draft.partial} onChange={(e) => set("partial", e.target.checked)} /> Buyers may take part of the lot
              </label>
            </Field>
          </div>
          {over && <p className="bf-callout bf-callout--warn">Lots from this plan would total {kg(over.declared + draft.total)}, more than the {kg(over.expected)} it expects. You will be asked for a reason when publishing.</p>}
        </section>

        <section className="ph-card bf-form-section">
          <h2>2. Quality and evidence</h2>
          <div className="bf-grid">
            {QUALITY_ATTRIBUTES.map((attr) => (
              <Field key={attr.name} label={`${attr.name}${attr.required ? "" : " (optional)"}`} error={errors[`q:${attr.name}`]}>
                <input value={draft.quality[attr.name] ?? ""} placeholder={attr.hint} onChange={(e) => set("quality", { ...draft.quality, [attr.name]: e.target.value })} />
              </Field>
            ))}
            <Field label="Standards" error={errors.standards} group>
              <div className="bf-checks">
                {STANDARDS.map((item) => (
                  <label key={item}>
                    <input type="checkbox" checked={draft.standards.includes(item)} onChange={(e) => set("standards", e.target.checked ? [...draft.standards, item] : draft.standards.filter((x) => x !== item))} /> {item}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Packaging" error={errors.packaging}>
              <input value={draft.packaging} placeholder="Crates, cartons…" onChange={(e) => set("packaging", e.target.value)} />
            </Field>
            <Field label="Pack size" error={errors.packSize}>
              <input value={draft.packSize} placeholder="20 kg" onChange={(e) => set("packSize", e.target.value)} />
            </Field>
            <Field label="Storage" error={errors.storage}>
              <input value={draft.storage} placeholder="Ambient, cold room…" onChange={(e) => set("storage", e.target.value)} />
            </Field>
            <Field label="Evidence" error={errors.evidence} wide group>
              <div className="sp-upload">
                <select value={evidenceType} onChange={(e) => setEvidenceType(e.target.value as Evidence["type"])}>
                  {EVIDENCE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                <label className="ph-btn">
                  <Upload size={14} /> Upload
                  <input
                    type="file"
                    hidden
                    onChange={(e) => {
                      const name = fileName(e);
                      if (name) set("evidence", [...draft.evidence, addEvidence(evidenceType, name)]);
                    }}
                  />
                </label>
                {draft.evidence.map((item) => (
                  <Pill key={item.id} tone="good">
                    {EVIDENCE_TYPES.find((type) => type.value === item.type)?.label}: {item.name}
                  </Pill>
                ))}
              </div>
            </Field>
            <Field label="Accuracy" error={errors.accuracy} wide group>
              <label className="bf-checks">
                <input type="checkbox" checked={!!draft.accuracyConfirmedAt} onChange={(e) => set("accuracyConfirmedAt", e.target.checked ? Date.now() : undefined)} /> I confirm this information is accurate; buyers rely on it.
              </label>
            </Field>
          </div>
        </section>

        <section className="ph-card bf-form-section">
          <h2>3. Price and delivery</h2>
          <div className="bf-grid">
            <Field label="Asking price (₫/kg, optional)" error={errors.askingPrice}>
              <input type="number" min={0} value={draft.askingPrice ?? ""} onChange={(e) => set("askingPrice", e.target.value ? Number(e.target.value) : undefined)} />
            </Field>
            <Field label="Delivery method" error={errors.deliveryMethod}>
              <select value={draft.deliveryMethod ?? ""} onChange={(e) => set("deliveryMethod", (e.target.value || undefined) as LotDraft["deliveryMethod"])}>
                <option value="">Choose…</option>
                {DELIVERY_METHODS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Handover location" error={errors.deliveryLocation} wide>
              <input value={draft.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
            </Field>
            <Field label="Other terms" wide>
              <input value={draft.termsNote ?? ""} onChange={(e) => set("termsNote", e.target.value)} />
            </Field>
          </div>
        </section>
        <FormProblem errors={errors} />
        <div className="bf-actions">
          <button type="button" className="ph-btn" onClick={() => save(true)}>
            Save draft
          </button>
          <button type="submit" className="ph-btn ph-btn--primary">
            Check and continue
          </button>
        </div>
      </form>
    </main>
  );
}

export function LotDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const lot = data.lots.find((item) => item.code === code);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<"publish" | "cancel" | null>(null);
  const [editing, setEditing] = useState(false);
  const [changes, setChanges] = useState({ total: 0, askingPrice: 0, availableUntil: "", reason: "" });
  if (!lot) {
    return (
      <main className="ph-main">
        <Link to="/supplier/lots" className="ph-back">
          <ArrowLeft size={16} /> Supply lots
        </Link>
        <p className="ph-empty">Lot {code} was not found.</p>
      </main>
    );
  }
  const over = overCapacity(lot, lot.code);
  const missing = lot.status === "DRAFT" ? validateLot(lot) : {};
  const editable = ["PUBLISHED", "PARTIALLY_RESERVED", "EXPIRED"].includes(lot.status);

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> Supply lots
      </Link>
      <PageHead
        eyebrow={`Supply lot ${lot.code}`}
        title={`${lot.crop} · ${lot.variety} · Grade ${lot.grade}`}
        summary={lot.description}
        actions={<Pill tone={LOT_TONE[lot.status]}>{LOT_LABEL[lot.status]}</Pill>}
      />
      <div className="bf-columns">
        <div className="bf-col-main">
          {lot.status === "DRAFT" && (
            <section className="ph-card bf-section">
              <h2>Publish</h2>
              {Object.keys(missing).length > 0 ? (
                <>
                  <p className="bf-callout bf-callout--warn">Still missing: {Object.values(missing).join(" ")}</p>
                  <Link to={`/supplier/lots/${lot.code}/edit`} className="ph-btn">
                    Edit draft
                  </Link>
                </>
              ) : (
                <>
                  <SellingGate />
                  <div className="bf-actions">
                    <Link to={`/supplier/lots/${lot.code}/edit`} className="ph-btn">
                      Edit draft
                    </Link>
                    <button
                      type="button"
                      className="ph-btn ph-btn--primary"
                      onClick={() => {
                        if (over) return setAsking("publish");
                        const result = publishLot(lot.code);
                        setErrors(result.ok ? {} : result.errors);
                      }}
                    >
                      Publish lot
                    </button>
                  </div>
                </>
              )}
              <FormProblem errors={errors} />
            </section>
          )}
          {lotTradable(lot) && (
            <section className="ph-card bf-section">
              <h2>Sell from this lot</h2>
              <div className="bf-actions">
                <Link to={`/supplier/sell-orders?lot=${lot.code}`} className="ph-btn">
                  <ListOrdered size={14} /> Place a sell order
                </Link>
                <Link to="/supplier/demands" className="ph-btn">
                  Answer a demand
                </Link>
                <Link to={`/supplier/auctions/new?lot=${lot.code}`} className="ph-btn">
                  <Gavel size={14} /> Start an auction
                </Link>
              </div>
            </section>
          )}
          <section className="ph-card bf-section">
            <h2>Details</h2>
            <Facts
              items={[
                ["Plan / area", `${lot.planCode} · ${lot.areaCode}`],
                ["Harvest", lot.harvestDate ? formatDate(lot.harvestDate) : lot.expectedHarvestDate ? `Expected ${formatDate(lot.expectedHarvestDate)}` : undefined],
                ["Available", `${formatDate(lot.availableFrom, false)} – ${formatDate(lot.availableUntil, false)}`],
                ["Quality", Object.entries(lot.quality).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(" · ")],
                ["Standards", lot.standards.join(", ")],
                ["Packaging", `${lot.packaging} · ${lot.packSize} · ${lot.storage}`],
                ["Evidence", lot.evidence.map((item) => item.name).join(", ")],
                ["Asking price", lot.askingPrice ? perKg(lot.askingPrice) : "Not set"],
                ["Delivery", `${lot.deliveryLocation}${lot.deliveryMethod ? ` · ${DELIVERY_METHODS.find((m) => m.value === lot.deliveryMethod)?.label}` : ""}`],
                ["Minimum order", lot.moq ? kg(lot.moq) : undefined],
                ["Other terms", lot.termsNote],
                ["Cancelled because", lot.cancelReason],
              ]}
            />
          </section>
          {editable && (
            <section className="ph-card bf-section">
              <h2>Change the lot</h2>
              {!editing ? (
                <div className="bf-actions">
                  <button
                    type="button"
                    className="ph-btn"
                    onClick={() => {
                      setChanges({ total: lot.total, askingPrice: lot.askingPrice ?? 0, availableUntil: lot.availableUntil, reason: "" });
                      setEditing(true);
                    }}
                  >
                    Edit quantity, price or dates
                  </button>
                  <button type="button" className="ph-btn ph-btn--warn" onClick={() => setAsking("cancel")}>
                    Cancel lot
                  </button>
                </div>
              ) : (
                <form
                  className="lc-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const result = updateLot(lot.code, { total: changes.total, askingPrice: changes.askingPrice || undefined, availableUntil: changes.availableUntil }, changes.reason);
                    setErrors(result.ok ? {} : result.errors);
                    if (result.ok) setEditing(false);
                  }}
                >
                  <div className="bf-grid">
                    <Field label="Total (kg)" error={errors.total} hint={`${kg(lot.reserved + lot.inTransaction)} held or sold`}>
                      <input type="number" value={changes.total} onChange={(e) => setChanges({ ...changes, total: Number(e.target.value) })} />
                    </Field>
                    <Field label="Asking price (₫/kg)" error={errors.askingPrice}>
                      <input type="number" value={changes.askingPrice || ""} onChange={(e) => setChanges({ ...changes, askingPrice: Number(e.target.value) })} />
                    </Field>
                    <Field label="Sell by" error={errors.availableUntil}>
                      <input type="date" value={changes.availableUntil} onChange={(e) => setChanges({ ...changes, availableUntil: e.target.value })} />
                    </Field>
                    <Field label="Why it changed (buyers see a new version)" error={errors.reason} wide>
                      <input value={changes.reason} onChange={(e) => setChanges({ ...changes, reason: e.target.value })} />
                    </Field>
                  </div>
                  <FormProblem errors={errors} />
                  <div className="bf-actions">
                    <button type="button" className="ph-btn" onClick={() => setEditing(false)}>
                      Back
                    </button>
                    <button type="submit" className="ph-btn ph-btn--primary">
                      Save new version
                    </button>
                  </div>
                </form>
              )}
              {!editing && <FormProblem errors={errors} />}
            </section>
          )}
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>Quantity</h2>
            <Facts
              items={[
                ["Total", kg(lot.total)],
                ["Reserved", kg(lot.reserved)],
                ["In transactions", kg(lot.inTransaction)],
                ["Free", <strong key="f">{kg(lotAvailable(lot))}</strong>],
              ]}
            />
          </section>
          {lot.versions.length > 0 && (
            <section className="ph-card">
              <h2>Versions</h2>
              <ol className="sp-versions">
                {[...lot.versions].reverse().map((version) => (
                  <li key={version.number}>
                    <strong>v{version.number}</strong> · {formatDateTime(version.at)}
                    <small>{version.reason}</small>
                    <small>{version.snapshot}</small>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
      <ReasonDialog
        open={asking === "publish"}
        title="More than the plan expects"
        text={over ? `Lots from ${lot.planCode} would total ${kg(over.declared + lot.total)}, above the expected ${kg(over.expected)}. Explain why to publish.` : ""}
        confirmLabel="Publish"
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const result = publishLot(lot.code, reason);
          return result.ok ? null : { reason: result.errors.overReason ?? "", form: result.errors.form ?? result.errors.gate ?? "" };
        }}
      />
      <ReasonDialog
        open={asking === "cancel"}
        title={`Cancel ${lot.code}`}
        text="A cancelled lot leaves the market. Held or sold kilograms must be released first."
        confirmLabel="Cancel lot"
        danger
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const result = cancelLot(lot.code, reason);
          return result.ok ? null : result.errors;
        }}
      />
    </main>
  );
}
