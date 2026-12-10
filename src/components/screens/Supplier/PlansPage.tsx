// B1: production plans on verified areas. A plan says what will be grown, when, on how many hectares
// and how much is expected; supply lots are created from a plan (B2).
import { useState } from "react";
import { Link } from "react-router-dom";
import { PackagePlus, Plus } from "lucide-react";
import { Field, PageHead } from "../Buyer/ui/parts";
import { kg } from "../Buyer/ui/format";
import { formatDate } from "../Buyer/model/time";
import { createPlan, freeHectares, METHODS, PRODUCTION_TYPES, SEASONS, toKg, UNITS, useSupplierData, verifiedAreas, type PlanDraft } from "./model/store";
import { FormProblem } from "./ui";

export default function PlansPage() {
  const data = useSupplierData();
  const [open, setOpen] = useState(false);
  const declared = (code: string) => data.lots.filter((lot) => lot.planCode === code && !["CANCELLED", "EXPIRED"].includes(lot.status)).reduce((sum, lot) => sum + lot.total, 0);
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Production planning"
        title="Production plans"
        summary={`${data.plans.length} plans on ${verifiedAreas(data).length} verified areas`}
        help="Plan each crop on a verified production area: season, planting and harvest windows, hectares and expected yield. Plans on the same area cannot use more hectares than the area has in overlapping periods."
        actions={
          verifiedAreas(data).length > 0 && !open ? (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setOpen(true)}>
              <Plus size={15} /> New plan
            </button>
          ) : undefined
        }
      />
      {verifiedAreas(data).length === 0 && (
        <p className="bf-gate">
          You need a verified production area first. <Link to="/supplier/verification#areas">Verification</Link>
        </p>
      )}
      {open && <PlanForm onDone={() => setOpen(false)} />}
      <section className="ph-card bo-panel">
        {data.plans.length === 0 ? (
          <p className="ph-empty">No plans yet.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Area</th>
                  <th>Season</th>
                  <th>Harvest</th>
                  <th className="at-num">Expected</th>
                  <th className="at-num">In lots</th>
                  <th aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {data.plans.map((plan) => (
                  <tr key={plan.code}>
                    <td className="at-product">
                      <strong>{plan.code}</strong>
                      <span>
                        {plan.crop} · {plan.variety} · {plan.hectares} ha · {plan.method}
                      </span>
                    </td>
                    <td className="at-plain">{plan.areaCode}</td>
                    <td className="at-plain">
                      {plan.season} {plan.year}
                    </td>
                    <td className="at-plain">
                      {formatDate(plan.harvestStart, false)} – {formatDate(plan.harvestEnd, false)}
                    </td>
                    <td className="at-num">{kg(toKg(plan))}</td>
                    <td className="at-num">{kg(declared(plan.code))}</td>
                    <td className="at-action">
                      <Link to={`/supplier/lots/new?plan=${plan.code}`} className="ph-btn">
                        <PackagePlus size={14} /> Create lot
                      </Link>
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

function PlanForm({ onDone }: { onDone: () => void }) {
  const data = useSupplierData();
  const areas = verifiedAreas(data);
  const year = new Date().getFullYear();
  const [draft, setDraft] = useState<PlanDraft>({ areaCode: areas[0]?.code ?? "", crop: "", variety: "", year, season: "", productionStart: "", productionEnd: "", plantingDate: "", hectares: 0, method: "", productionType: "", harvestStart: "", harvestEnd: "", expectedQuantity: 0, unit: "kg", notes: "", risks: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const area = areas.find((item) => item.code === draft.areaCode);
  const crop = area?.crops.find((item) => item.crop === draft.crop);
  const free = area && draft.productionStart && draft.productionEnd ? freeHectares(area.code, draft.productionStart, draft.productionEnd) : area?.hectares;

  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = createPlan(draft);
        if (result.ok) onDone();
        else setErrors(result.errors);
      }}
    >
      <h2>New production plan</h2>
      <div className="bf-grid">
        <Field label="Production area" error={errors.areaCode}>
          <select value={draft.areaCode} onChange={(e) => setDraft({ ...draft, areaCode: e.target.value, crop: "", variety: "" })}>
            {areas.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name} ({item.hectares} ha)</option>)}
          </select>
        </Field>
        <Field label="Crop" error={errors.crop} hint="Crops declared for this area">
          <select value={draft.crop} onChange={(e) => setDraft({ ...draft, crop: e.target.value, variety: area?.crops.find((item) => item.crop === e.target.value)?.variety ?? "" })}>
            <option value="">Choose…</option>
            {Array.from(new Set(area?.crops.map((item) => item.crop))).map((name) => <option key={name}>{name}</option>)}
          </select>
        </Field>
        <Field label="Variety" error={errors.variety}>
          <select value={draft.variety} onChange={(e) => set("variety", e.target.value)}>
            <option value="">Choose…</option>
            {area?.crops.filter((item) => item.crop === draft.crop).map((item) => <option key={item.id}>{item.variety}</option>)}
          </select>
        </Field>
        <Field label="Year" error={errors.year}>
          <input type="number" min={year} value={draft.year} onChange={(e) => set("year", Number(e.target.value))} />
        </Field>
        <Field label="Season" error={errors.season}>
          <select value={draft.season} onChange={(e) => set("season", e.target.value)}>
            <option value="">Choose…</option>
            {SEASONS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Production starts" error={errors.productionStart}>
          <input type="date" value={draft.productionStart} onChange={(e) => set("productionStart", e.target.value)} />
        </Field>
        <Field label="Production ends" error={errors.productionEnd}>
          <input type="date" value={draft.productionEnd} onChange={(e) => set("productionEnd", e.target.value)} />
        </Field>
        <Field label="Planting date" error={errors.plantingDate}>
          <input type="date" value={draft.plantingDate} onChange={(e) => set("plantingDate", e.target.value)} />
        </Field>
        <Field label="Harvest from" error={errors.harvest}>
          <input type="date" value={draft.harvestStart} onChange={(e) => set("harvestStart", e.target.value)} />
        </Field>
        <Field label="Harvest to">
          <input type="date" value={draft.harvestEnd} onChange={(e) => set("harvestEnd", e.target.value)} />
        </Field>
        <Field label="Hectares" error={errors.hectares} hint={free !== undefined ? `${free} ha free in that period` : undefined}>
          <input type="number" step="0.1" min={0} value={draft.hectares || ""} onChange={(e) => set("hectares", Number(e.target.value))} />
        </Field>
        <Field label="Farming method" error={errors.method}>
          <select value={draft.method} onChange={(e) => set("method", e.target.value)}>
            <option value="">{crop?.method ? `Declared: ${crop.method}` : "Choose…"}</option>
            {METHODS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Grown in" error={errors.productionType}>
          <select value={draft.productionType} onChange={(e) => set("productionType", e.target.value)}>
            <option value="">Choose…</option>
            {PRODUCTION_TYPES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Expected yield" error={errors.expectedQuantity}>
          <input type="number" min={0} value={draft.expectedQuantity || ""} onChange={(e) => set("expectedQuantity", Number(e.target.value))} />
        </Field>
        <Field label="Unit" error={errors.unit}>
          <select value={draft.unit} onChange={(e) => set("unit", e.target.value as PlanDraft["unit"])}>
            {UNITS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Notes" wide>
          <input value={draft.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
        </Field>
        <Field label="Risks (weather, pests…)" wide>
          <input value={draft.risks ?? ""} onChange={(e) => set("risks", e.target.value)} />
        </Field>
      </div>
      <FormProblem errors={errors} />
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          Save plan
        </button>
      </div>
    </form>
  );
}
