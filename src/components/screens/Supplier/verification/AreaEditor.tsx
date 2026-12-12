// One production area: location (map suggestion or typed by hand), land, crops and documents.
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, MapPin, Plus, Trash2 } from "lucide-react";
import { Field } from "../../Buyer/ui/parts";
import { Combobox, toOptions } from "@/components/ui/Combobox";
import {
  AddressSearch,
  CoordinatorAsk,
  FormSection,
  HeadActions,
  PaperFields,
  ProvinceInput,
  requestedDocuments,
  ServerProblem,
  Timeline,
  usePapers,
} from "@/components/verification/VerificationKit";
import { supplierApi, useAction, useVarieties } from "@/lib/verification/api";
import { canSubmit, formatWhen, METHOD_LABEL, ownerCanEdit, OWNERSHIP_LABEL } from "@/lib/verification/labels";
import type { Area, AreaInput, CropInput, CultivationMethod, OwnershipType } from "@/lib/verification/types";

const emptyCrop = (): CropInput => ({ varietyId: null, cultivationAreaHa: null, cultivationMethod: "", season: "", plantingDate: "", harvestDate: "", expectedYieldKg: null });

const toInput = (area?: Area): AreaInput =>
  area
    ? {
        areaName: area.areaName,
        province: area.province,
        ward: area.ward,
        detailAddress: area.detailAddress,
        locationSource: area.locationSource,
        placeRef: area.placeRef,
        latitude: area.latitude === null ? null : Number(area.latitude),
        longitude: area.longitude === null ? null : Number(area.longitude),
        totalAreaHa: Number(area.totalAreaHa),
        ownershipType: area.ownershipType,
        puc: area.puc ?? "",
        crops: area.crops.map((crop) => ({
          varietyId: crop.varietyId,
          cultivationAreaHa: Number(crop.cultivationAreaHa),
          cultivationMethod: crop.cultivationMethod ?? "",
          season: crop.season ?? "",
          plantingDate: crop.plantingDate ?? "",
          harvestDate: crop.harvestDate ?? "",
          expectedYieldKg: crop.expectedYieldKg === null ? null : Number(crop.expectedYieldKg),
        })),
      }
    : { areaName: "", province: "", ward: "", detailAddress: "", locationSource: "MANUAL", placeRef: null, latitude: null, longitude: null, totalAreaHa: null, ownershipType: "", puc: "", crops: [emptyCrop()] };

const num = (value: string) => (value === "" ? null : Number(value));
const CRITICAL: (keyof AreaInput)[] = ["province", "ward", "detailAddress", "locationSource", "latitude", "longitude", "totalAreaHa", "ownershipType", "puc", "crops"];

/** The land proof that fits how the land is held, and what its fields are called. */
const PROOF: Record<string, { title: string; labels: Record<string, string>; ends?: boolean }> = {
  OWNED: { title: "Land use right certificate", labels: { documentNo: "Certificate number", holderName: "Holder" } },
  LEASED: { title: "Land lease contract", labels: { documentNo: "Contract number", holderName: "Lessor" }, ends: true },
  CONTRACT_FARMING: { title: "Contract farming agreement", labels: { documentNo: "Contract number", holderName: "Partner" }, ends: true },
  COOPERATIVE_MANAGED: { title: "Cooperative's confirmation", labels: { documentNo: "Confirmation number", holderName: "Cooperative" } },
  OTHER: { title: "Commune's confirmation", labels: { documentNo: "Confirmation number", holderName: "Confirmed by" } },
};
const CERTIFIED = ["VIETGAP", "GLOBALGAP", "ORGANIC"];
const METHOD_OPTIONS = toOptions(METHOD_LABEL);
const OWNERSHIP_OPTIONS = toOptions(OWNERSHIP_LABEL);

function missingFields(input: AreaInput): string[] {
  const out: string[] = [];
  if (!input.areaName.trim()) out.push("Area name");
  if (!input.province.trim() || !input.ward.trim() || !input.detailAddress.trim()) out.push("Address");
  if (!(input.totalAreaHa && input.totalAreaHa > 0)) out.push("Total area");
  if (!input.ownershipType) out.push("Land use right");
  if (!input.crops.some((crop) => crop.varietyId && crop.cultivationAreaHa)) out.push("At least one crop");
  return out;
}

export function AreaEditor({ area, onBack, onChange, highlight }: { area?: Area; onBack: () => void; onChange: (area: Area) => void; highlight?: boolean }) {
  const saved = useMemo(() => toInput(area), [area]);
  const [draft, setDraft] = useState<AreaInput>(saved);
  useEffect(() => setDraft(saved), [saved]);
  const varieties = useVarieties();
  const cropOptions = useMemo(() => toOptions(Array.from(new Set(varieties.map((item) => item.crop))).sort()), [varieties]);
  const { busy, problem, run } = useAction();
  const [tried] = useState(!!highlight);

  const status = area?.review.status ?? "NOT_SUBMITTED";
  const editable = ownerCanEdit(status);
  const certified = draft.crops.some((crop) => CERTIFIED.includes(crop.cultivationMethod));
  const required = useMemo(() => ["LAND_USE_PROOF", ...(certified ? ["PRODUCTION_STANDARD_CERT"] : [])], [certified]);
  const proof = PROOF[draft.ownershipType] ?? null;
  const requested = area ? requestedDocuments(area.review, area.decisions) : [];
  const extra = useMemo(() => requested.filter((item) => !required.includes(item)), [requested, required]);
  const shown = useMemo(() => [...required, ...extra], [required, extra]);
  const papers = usePapers(shown, area?.documents ?? []);
  const areaDirty = !area || JSON.stringify(draft) !== JSON.stringify(saved);
  const dirty = areaDirty || papers.dirty;
  const critical = status === "VERIFIED" && (CRITICAL.some((key) => JSON.stringify(draft[key]) !== JSON.stringify(saved[key])) || papers.dirty);
  const server = problem?.fields ?? {};
  const errors: Record<string, string> = {
    ...(tried && !draft.areaName.trim() ? { areaName: "Required" } : {}),
    ...(tried && !draft.province.trim() ? { province: "Required" } : {}),
    ...(tried && !draft.ward.trim() ? { ward: "Required" } : {}),
    ...(tried && !draft.detailAddress.trim() ? { detailAddress: "Required" } : {}),
    ...(tried && !(draft.totalAreaHa && draft.totalAreaHa > 0) ? { totalAreaHa: "Required" } : {}),
    ...(tried && !draft.ownershipType ? { ownershipType: "Required" } : {}),
    ...server,
  };
  const paper = (doc: string, heading?: boolean) => <PaperFields key={doc} papers={papers} type={doc} editable={editable} heading={heading} serverErrors={server} />;
  const paperDone = (doc: string) => !papers.incomplete.includes(doc);
  useEffect(() => {
    if (highlight) papers.showMissing();
    // Only when the review step opens this area to show what is missing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight]);
  const used = draft.crops.reduce((sum, crop) => sum + (crop.cultivationAreaHa ?? 0), 0);
  const over = !!draft.totalAreaHa && used > draft.totalAreaHa;
  const missing = missingFields(draft);

  const set = <K extends keyof AreaInput>(key: K, value: AreaInput[K]) => setDraft((current) => ({ ...current, [key]: value }));
  /** Typing over a picked address makes it a hand-typed one, which the coordinator confirms. */
  const setAddress = (key: "province" | "ward" | "detailAddress", value: string) =>
    setDraft((current) => ({ ...current, [key]: value, locationSource: "MANUAL", placeRef: null, latitude: null, longitude: null }));
  const setCrop = (index: number, change: Partial<CropInput>) => set("crops", draft.crops.map((crop, i) => (i === index ? { ...crop, ...change } : crop)));
  const cropOf = (varietyId: number | null) => varieties.find((item) => item.id === varietyId)?.crop ?? "";
  const [cropNames, setCropNames] = useState<Record<number, string>>({});

  /** Saves the area, then its documents; returns the area as saved, or undefined when something failed. */
  const save = async (): Promise<Area | undefined> => {
    let target = area;
    if (areaDirty) {
      target = await run("save", () => (area ? supplierApi.saveArea(area.id, draft) : supplierApi.createArea(draft)));
      if (!target) return undefined;
      onChange(target);
    }
    if (!target) return undefined;
    const id = target.id;
    const next = await papers.save((doc, fields) => run("save", () => supplierApi.declareArea(id, doc, fields)));
    if (next === null) return undefined;
    if (next) onChange(next);
    return next ?? target;
  };

  return (
    <div className="vf-page">
      <div className="vf-area-head">
        <button type="button" className="ph-back ph-link-btn" onClick={onBack}>
          <ArrowLeft size={16} /> All areas
        </button>
        <h2>{area ? `${area.areaCode} · ${area.areaName}` : "New area"}</h2>
        <HeadActions status={status} editable={editable} busy={busy} dirty={dirty} canSend={false} saveLabel={!area || canSubmit(status) ? "Save draft" : "Save changes"} onSave={() => void save()} />
      </div>
      <div className="vf-page vf-identity">
          {area && <CoordinatorAsk review={area.review} decisions={area.decisions} />}
          {area?.review.verifiedAt && status === "VERIFIED" && <p className="vf-meta">Verified {formatWhen(area.review.verifiedAt)}{area.pucVerified ? " · PUC checked" : ""}</p>}
          {area?.inspection.requested && <p className="bf-callout">Field inspection {area.inspection.result ? `done: ${area.inspection.result}` : "scheduled"}</p>}
          {critical && <p className="bf-callout bf-callout--warn">Saving sends this area for re-verification.</p>}
          <ServerProblem problem={problem} />

          <FormSection title="Location" done={!missing.includes("Address") && !!draft.areaName.trim()}>
            <div className="bf-grid">
              <Field label="Area name" required error={errors.areaName} wide>
                <input value={draft.areaName} disabled={!editable} placeholder="e.g. North orchard" onChange={(event) => set("areaName", event.target.value)} />
              </Field>
              {editable && (
                <div className="bf-field--wide">
                  <AddressSearch
                    placeholder="Search the address of the area"
                    onPick={(place) =>
                      setDraft((current) => ({
                        ...current,
                        province: place.province ?? current.province,
                        ward: place.ward ?? current.ward,
                        detailAddress: place.formattedAddress || current.detailAddress,
                        locationSource: place.latitude !== null && place.longitude !== null ? "SUGGESTION" : "MANUAL",
                        placeRef: place.placeRef,
                        latitude: place.latitude,
                        longitude: place.longitude,
                      }))
                    }
                  />
                </div>
              )}
              <Field label="Province" required error={errors.province}>
                <ProvinceInput id="area-province" value={draft.province} disabled={!editable} onChange={(value) => setAddress("province", value)} />
              </Field>
              <Field label="Ward / commune" required error={errors.ward}>
                <input value={draft.ward} disabled={!editable} onChange={(event) => setAddress("ward", event.target.value)} />
              </Field>
              <Field label="Detailed address" required error={errors.detailAddress || errors.locationSource || errors.latitude} wide>
                <input value={draft.detailAddress} disabled={!editable} onChange={(event) => setAddress("detailAddress", event.target.value)} />
              </Field>
            </div>
            <p className="vf-located">
              <MapPin size={14} aria-hidden="true" />
              {draft.locationSource === "SUGGESTION" && draft.latitude !== null && draft.longitude !== null ? (
                <>
                  Pinned {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}
                  <a href={`https://www.openstreetmap.org/?mlat=${draft.latitude}&mlon=${draft.longitude}#map=16/${draft.latitude}/${draft.longitude}`} target="_blank" rel="noreferrer" className="ph-link-btn">
                    Map <ExternalLink size={12} />
                  </a>
                </>
              ) : (
                <>Typed by hand · the coordinator confirms the location</>
              )}
            </p>
          </FormSection>

          <FormSection title="Land" done={!missing.includes("Total area") && !missing.includes("Land use right") && required.filter((doc) => doc !== "PRODUCTION_STANDARD_CERT").every(paperDone)}>
            <div className="bf-grid bf-grid--3">
              <Field label="Total area (ha)" required error={errors.totalAreaHa}>
                <input type="number" min={0} step="0.01" inputMode="decimal" value={draft.totalAreaHa ?? ""} disabled={!editable} onChange={(event) => set("totalAreaHa", num(event.target.value))} />
              </Field>
              <Field label="Land use right" required error={errors.ownershipType}>
                <Combobox
                  value={draft.ownershipType}
                  options={OWNERSHIP_OPTIONS}
                  disabled={!editable}
                  ariaLabel="Land use right"
                  onChange={(value) => set("ownershipType", value as OwnershipType)}
                />
              </Field>
              <Field label="PUC code" error={errors.puc}>
                <input value={draft.puc} disabled={!editable} onChange={(event) => set("puc", event.target.value)} />
              </Field>
            </div>
            {proof && (
              <div className="bf-grid bf-grid--3 vf-paper-block">
                <PaperFields papers={papers} type="LAND_USE_PROOF" editable={editable} heading title={proof.title} labels={proof.labels} hide={proof.ends ? [] : ["validUntil"]} serverErrors={server} />
              </div>
            )}
          </FormSection>

          <FormSection
            title="Crops"
            done={!missing.includes("At least one crop") && !over}
            aside={
              <span className={over ? "vf-crop-total is-over" : "vf-crop-total"}>
                {used} / {draft.totalAreaHa ?? 0} ha
              </span>
            }
          >
            <div className="vf-crops">
              {draft.crops.map((crop, index) => {
                const name = cropNames[index] ?? cropOf(crop.varietyId);
                const prefix = `crops[${index}]`;
                const err = (key: string) => errors[`${prefix}.${key}`];
                const variety = varieties.find((item) => item.id === crop.varietyId);
                return (
                  <div key={index} className="vf-crop">
                    <header className="vf-crop-head">
                      <span className="vf-crop-no">{index + 1}</span>
                      <strong>{name ? `${name}${variety ? ` · ${variety.name}` : ""}` : "New crop"}</strong>
                      {crop.cultivationAreaHa ? <small>{crop.cultivationAreaHa} ha</small> : null}
                      {editable && draft.crops.length > 1 && (
                        <button
                          type="button"
                          className="ph-btn ph-btn--icon vf-crop-remove"
                          aria-label={`Remove crop ${index + 1}`}
                          onClick={() => {
                            set("crops", draft.crops.filter((_, i) => i !== index));
                            setCropNames({});
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </header>
                    <div className="vf-crop-grid">
                      <Field label="Crop" required error={err("varietyId") && !name ? err("varietyId") : undefined}>
                        <Combobox
                          value={name}
                          options={cropOptions}
                          disabled={!editable}
                          ariaLabel="Crop"
                          onChange={(value) => {
                            setCropNames((current) => ({ ...current, [index]: value }));
                            setCrop(index, { varietyId: null });
                          }}
                        />
                      </Field>
                      <Field label="Variety" required error={name ? err("varietyId") : undefined}>
                        <Combobox
                          value={crop.varietyId === null ? "" : String(crop.varietyId)}
                          options={varieties.filter((item) => item.crop === name).map((item) => ({ value: String(item.id), label: item.name, hint: item.originRegion ?? undefined }))}
                          disabled={!editable || !name}
                          placeholder={name ? "Choose…" : "Choose a crop first"}
                          ariaLabel="Variety"
                          onChange={(value) => setCrop(index, { varietyId: num(value) })}
                        />
                      </Field>
                      <Field label="Area (ha)" required error={err("cultivationAreaHa")}>
                        <input type="number" min={0} step="0.01" inputMode="decimal" value={crop.cultivationAreaHa ?? ""} disabled={!editable} onChange={(event) => setCrop(index, { cultivationAreaHa: num(event.target.value) })} />
                      </Field>
                      <Field label="Method" required error={err("cultivationMethod")}>
                        <Combobox value={crop.cultivationMethod} options={METHOD_OPTIONS} disabled={!editable} ariaLabel="Method" onChange={(value) => setCrop(index, { cultivationMethod: value as CultivationMethod })} />
                      </Field>
                    </div>
                    {errors[prefix] && <small className="bf-error">{errors[prefix]}</small>}
                  </div>
                );
              })}
              {errors.crops && <small className="bf-error">{errors.crops}</small>}
              {editable && (
                <button type="button" className="vf-crop-add" onClick={() => set("crops", [...draft.crops, emptyCrop()])}>
                  <Plus size={14} /> Add crop
                </button>
              )}
            </div>
          </FormSection>

          {certified && (
            <FormSection title={`${Array.from(new Set(draft.crops.map((crop) => crop.cultivationMethod).filter((method) => CERTIFIED.includes(method)))).map((method) => METHOD_LABEL[method as CultivationMethod]).join(" / ")} certificate`} done={paperDone("PRODUCTION_STANDARD_CERT")}>
              <div className="bf-grid bf-grid--3">{paper("PRODUCTION_STANDARD_CERT")}</div>
            </FormSection>
          )}

          {extra.length > 0 && (
            <FormSection title="Requested by the coordinator" done={extra.every(paperDone)}>
              <div className="bf-grid">{extra.map((doc) => paper(doc, true))}</div>
            </FormSection>
          )}

          {area && (area.decisions.length > 0 || area.history.length > 0) && (
            <FormSection title="History">
              <Timeline decisions={area.decisions} history={area.history} />
            </FormSection>
          )}
      </div>
    </div>
  );
}
