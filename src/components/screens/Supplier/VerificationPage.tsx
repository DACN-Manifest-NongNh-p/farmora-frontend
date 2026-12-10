// B0: the supplier's identity (B0.1–B0.2) and each production area (B0.3–B0.4) are verified
// separately by a coordinator. Selling opens once the identity and at least one area are verified.
import { useState } from "react";
import { MapPin, Plus, Trash2, Upload } from "lucide-react";
import { Facts, Field, History, PageHead, Pill } from "../Buyer/ui/parts";
import { CROPS, PROVINCES, SUPPLY_REGIONS, varietiesOf } from "../Buyer/model/catalog";
import { formatDateTime } from "../Buyer/model/time";
import {
  addDoc,
  declareArea,
  emptyCrop,
  METHODS,
  REQUIRED_DOCS,
  resubmitArea,
  saveIdentity,
  SEASONS,
  submitIdentity,
  SUPPLIER_TYPE_LABEL,
  useSupplierData,
  type AreaDraft,
} from "./model/store";
import type { ProductionArea, SupplierProfile } from "./model/types";
import { FormProblem } from "./ui";
import { fileName, VERIFY_LABEL, VERIFY_TONE } from "./labels";

const REGIONS = Array.from(new Set([...SUPPLY_REGIONS, ...PROVINCES])).sort();

export default function VerificationPage() {
  const data = useSupplierData();
  const [declaring, setDeclaring] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Verification"
        title="Identity and production areas"
        summary="A coordinator checks your identity first, then each production area on its own."
        help="Submit your identity with the documents for your supplier type. Once it is verified, declare each production area with its location, crops and documents (and its PUC code if you have one). You can sell only from verified areas."
      />
      <IdentityCard profile={data.profile} />
      <section className="ph-card bf-section" id="areas">
        <header className="lc-head">
          <h2>
            <MapPin size={18} /> Production areas
          </h2>
          {data.profile.status === "VERIFIED" && !declaring && (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setDeclaring(true)}>
              <Plus size={15} /> Declare an area
            </button>
          )}
        </header>
        {data.profile.status !== "VERIFIED" && <p className="bf-gate">Areas can be declared once your identity is verified (BR-B0-14).</p>}
        {declaring && <AreaForm onDone={() => setDeclaring(false)} />}
        {data.areas.length === 0 && !declaring && <p className="ph-empty">No production areas yet.</p>}
        <div className="sp-areas">
          {data.areas.map((area) =>
            editing === area.code ? (
              <AreaForm key={area.code} area={area} onDone={() => setEditing(null)} />
            ) : (
              <AreaCard key={area.code} area={area} onEdit={() => setEditing(area.code)} />
            ),
          )}
        </div>
      </section>
    </main>
  );
}

function IdentityCard({ profile: saved }: { profile: SupplierProfile }) {
  const [profile, setProfile] = useState<SupplierProfile>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const locked = saved.status === "PENDING_VERIFICATION" || saved.status === "VERIFIED";
  const set = <K extends keyof SupplierProfile>(key: K, value: SupplierProfile[K]) => setProfile((current) => ({ ...current, [key]: value }));
  const docs = REQUIRED_DOCS[profile.type];

  return (
    <section className="ph-card bf-section">
      <header className="lc-head">
        <h2>Identity</h2>
        <Pill tone={VERIFY_TONE[saved.status]}>{VERIFY_LABEL[saved.status]}</Pill>
      </header>
      {saved.coordinatorNote && saved.status !== "VERIFIED" && <p className="bf-callout bf-callout--warn">Coordinator: “{saved.coordinatorNote}”</p>}
      {locked ? (
        <Facts
          items={[
            ["Type", SUPPLIER_TYPE_LABEL[saved.type]],
            ["Name", saved.name],
            ["Contact", `${saved.contactName} · ${saved.phone} · ${saved.email}`],
            ["Address", `${saved.address}, ${saved.province}`],
            ["Representative", saved.representative],
            ["ID number", saved.idNumber],
            ["Tax code", saved.taxCode],
            ["Registration number", saved.registrationNumber],
            ["Documents", saved.documents.map((doc) => `${doc.type} (${doc.name})`).join(", ")],
          ]}
        />
      ) : (
        <form
          className="lc-form"
          onSubmit={(event) => {
            event.preventDefault();
            const result = submitIdentity(profile);
            setErrors(result.ok ? {} : result.errors);
            setNotice(result.ok ? "Sent. A coordinator reviews it." : "");
          }}
        >
          <div className="bf-grid">
            <Field label="Supplier type">
              <select value={profile.type} onChange={(e) => set("type", e.target.value as SupplierProfile["type"])}>
                {Object.entries(SUPPLIER_TYPE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label="Name" error={errors.name}>
              <input value={profile.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Contact person">
              <input value={profile.contactName} onChange={(e) => set("contactName", e.target.value)} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input value={profile.phone} onChange={(e) => set("phone", e.target.value)} />
            </Field>
            <Field label="Email" error={errors.email}>
              <input value={profile.email} onChange={(e) => set("email", e.target.value)} />
            </Field>
            <Field label="Province">
              <select value={profile.province} onChange={(e) => set("province", e.target.value)}>
                {REGIONS.map((item) => <option key={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Address" error={errors.address} wide>
              <input value={profile.address} onChange={(e) => set("address", e.target.value)} />
            </Field>
            {profile.type === "INDIVIDUAL" ? (
              <Field label="ID number (CCCD)" error={errors.idNumber}>
                <input value={profile.idNumber ?? ""} onChange={(e) => set("idNumber", e.target.value)} />
              </Field>
            ) : (
              <Field label="Representative" error={errors.representative}>
                <input value={profile.representative ?? ""} onChange={(e) => set("representative", e.target.value)} />
              </Field>
            )}
            {(profile.type === "COOPERATIVE" || profile.type === "ENTERPRISE") && (
              <Field label="Tax code" error={errors.taxCode}>
                <input value={profile.taxCode ?? ""} onChange={(e) => set("taxCode", e.target.value)} />
              </Field>
            )}
            {profile.type === "ENTERPRISE" && (
              <Field label="Enterprise registration number" error={errors.registrationNumber}>
                <input value={profile.registrationNumber ?? ""} onChange={(e) => set("registrationNumber", e.target.value)} />
              </Field>
            )}
            <Field label="Documents" error={errors.documents} wide group>
              <ul className="sp-docs">
                {docs.map((type) => {
                  const doc = profile.documents.find((item) => item.type === type);
                  return (
                    <li key={type}>
                      <span>{type}</span>
                      {doc ? (
                        <Pill tone="good">{doc.name}</Pill>
                      ) : (
                        <label className="ph-btn">
                          <Upload size={14} /> Upload
                          <input
                            type="file"
                            hidden
                            onChange={(e) => {
                              const name = fileName(e);
                              if (name) set("documents", [...profile.documents, addDoc("profile", type, name)]);
                            }}
                          />
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Field>
          </div>
          <FormProblem errors={errors} />
          <div className="bf-actions">
            {notice && <span className="ph-muted">{notice}</span>}
            <button
              type="button"
              className="ph-btn"
              onClick={() => {
                const result = saveIdentity(profile);
                setNotice(result.ok ? "Saved." : "");
                setErrors(result.ok ? {} : result.errors);
              }}
            >
              Save
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              {saved.status === "NEEDS_ADDITIONAL_INFORMATION" ? "Send again" : "Submit for verification"}
            </button>
          </div>
        </form>
      )}
      <History entries={saved.history} title="Identity history" self="SUPPLIER" />
    </section>
  );
}

function AreaCard({ area, onEdit }: { area: ProductionArea; onEdit: () => void }) {
  return (
    <article className="sp-area">
      <header className="lc-head">
        <h3>
          {area.code} · {area.name}
        </h3>
        <Pill tone={VERIFY_TONE[area.status]}>{VERIFY_LABEL[area.status]}</Pill>
      </header>
      {area.coordinatorNote && area.status !== "VERIFIED" && <p className="bf-callout bf-callout--warn">Coordinator: “{area.coordinatorNote}”</p>}
      <Facts
        items={[
          ["Location", `${area.address}, ${area.commune}, ${area.province} (${area.lat}, ${area.lng})`],
          ["Area", `${area.hectares} ha · ${area.ownership}`],
          ["Crops", area.crops.map((crop) => `${crop.crop} ${crop.variety} · ${crop.hectares} ha · ${crop.method || "Conventional"} · ${crop.season}`).join("; ")],
          ["PUC", area.puc ? `${area.puc} ${area.pucVerified ? "(checked by the coordinator)" : "(not checked yet)"}` : undefined],
          ["Documents", area.documents.map((doc) => doc.type).join(", ")],
          ["Declared", formatDateTime(area.createdAt)],
        ]}
      />
      {(area.status === "NEEDS_ADDITIONAL_INFORMATION" || area.status === "REJECTED") && (
        <div className="bf-actions">
          <button type="button" className="ph-btn ph-btn--primary" onClick={onEdit}>
            Update and send again
          </button>
        </div>
      )}
    </article>
  );
}

const DOC_TYPES = ["Land use certificate", "Lease contract", "Field photos", "PUC certificate", "Other"];

function AreaForm({ area, onDone }: { area?: ProductionArea; onDone: () => void }) {
  const [draft, setDraft] = useState<AreaDraft>(
    area
      ? { name: area.name, province: area.province, commune: area.commune, address: area.address, lat: area.lat, lng: area.lng, hectares: area.hectares, ownership: area.ownership, crops: area.crops, puc: area.puc, documents: area.documents }
      : { name: "", province: "Binh Thuan", commune: "", address: "", lat: 11, lng: 108, hectares: 0, ownership: "", crops: [emptyCrop()], puc: "", documents: [] },
  );
  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AreaDraft>(key: K, value: AreaDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const setCrop = (index: number, change: Partial<AreaDraft["crops"][number]>) => set("crops", draft.crops.map((crop, i) => (i === index ? { ...crop, ...change } : crop)));

  return (
    <form
      className="lc-form lc-inset"
      onSubmit={(event) => {
        event.preventDefault();
        const result = area ? resubmitArea(area.code, draft) : declareArea(draft);
        if (result.ok) onDone();
        else setErrors(result.errors);
      }}
    >
      <h3>{area ? `Update ${area.code}` : "Declare a production area"}</h3>
      <div className="bf-grid">
        <Field label="Area name" error={errors.name}>
          <input value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Province" error={errors.province}>
          <select value={draft.province} onChange={(e) => set("province", e.target.value)}>
            {REGIONS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Commune / ward" error={errors.commune}>
          <input value={draft.commune} onChange={(e) => set("commune", e.target.value)} />
        </Field>
        <Field label="Address" error={errors.address}>
          <input value={draft.address} onChange={(e) => set("address", e.target.value)} />
        </Field>
        <Field label="Latitude" error={errors.location}>
          <input type="number" step="0.0001" value={draft.lat} onChange={(e) => set("lat", Number(e.target.value))} />
        </Field>
        <Field label="Longitude">
          <input type="number" step="0.0001" value={draft.lng} onChange={(e) => set("lng", Number(e.target.value))} />
        </Field>
        <Field label="Total area (ha)" error={errors.hectares}>
          <input type="number" step="0.1" min={0} value={draft.hectares} onChange={(e) => set("hectares", Number(e.target.value))} />
        </Field>
        <Field label="Land use right / who manages it" error={errors.ownership}>
          <input value={draft.ownership} placeholder="Own land (certificate), lease…" onChange={(e) => set("ownership", e.target.value)} />
        </Field>
        <Field label="PUC code (optional)" error={errors.puc} hint="Planting area code, if registered. The coordinator checks it against the registry.">
          <input value={draft.puc ?? ""} onChange={(e) => set("puc", e.target.value)} />
        </Field>
        <Field label="Crops" error={errors.crops} wide group>
          <div className="lc-rows">
            {draft.crops.map((crop, i) => (
              <div key={crop.id} className="sp-crop">
                <select aria-label="Crop" value={crop.crop} onChange={(e) => setCrop(i, { crop: e.target.value, variety: "" })}>
                  <option value="">Crop…</option>
                  {CROPS.map((item) => <option key={item.name}>{item.name}</option>)}
                </select>
                <select aria-label="Variety" value={crop.variety} onChange={(e) => setCrop(i, { variety: e.target.value })}>
                  <option value="">Variety…</option>
                  {varietiesOf(crop.crop).map((item) => <option key={item}>{item}</option>)}
                </select>
                <input aria-label="Hectares" type="number" step="0.1" placeholder="ha" value={crop.hectares || ""} onChange={(e) => setCrop(i, { hectares: Number(e.target.value) })} />
                <select aria-label="Method" value={crop.method} onChange={(e) => setCrop(i, { method: e.target.value })}>
                  <option value="">Method…</option>
                  {METHODS.map((item) => <option key={item}>{item}</option>)}
                </select>
                <select aria-label="Season" value={crop.season} onChange={(e) => setCrop(i, { season: e.target.value })}>
                  <option value="">Season…</option>
                  {SEASONS.map((item) => <option key={item}>{item}</option>)}
                </select>
                <label>
                  Planting <input type="date" value={crop.plantingFrom} onChange={(e) => setCrop(i, { plantingFrom: e.target.value })} />
                </label>
                <label>
                  Harvest <input type="date" value={crop.harvestFrom} onChange={(e) => setCrop(i, { harvestFrom: e.target.value })} />
                </label>
                <input aria-label="Expected yield (kg)" type="number" placeholder="Yield kg" value={crop.expectedYield || ""} onChange={(e) => setCrop(i, { expectedYield: Number(e.target.value) })} />
                {draft.crops.length > 1 && (
                  <button type="button" className="ph-btn ph-btn--icon" aria-label="Remove crop" onClick={() => set("crops", draft.crops.filter((_, j) => j !== i))}>
                    <Trash2 size={14} />
                  </button>
                )}
                {errors[`crop${i}`] && <small className="bf-error">{errors[`crop${i}`]}</small>}
              </div>
            ))}
            <button type="button" className="ph-link-btn" onClick={() => set("crops", [...draft.crops, emptyCrop()])}>
              <Plus size={14} /> Add crop
            </button>
          </div>
        </Field>
        <Field label="Documents and photos" error={errors.documents} wide group>
          <div className="sp-upload">
            <select value={docType} onChange={(e) => setDocType(e.target.value)}>
              {DOC_TYPES.map((item) => <option key={item}>{item}</option>)}
            </select>
            <label className="ph-btn">
              <Upload size={14} /> Upload
              <input
                type="file"
                hidden
                onChange={(e) => {
                  const name = fileName(e);
                  if (name) set("documents", [...draft.documents, { id: `D-${Date.now()}`, type: docType, name, uploadedAt: Date.now() }]);
                }}
              />
            </label>
            {draft.documents.map((doc) => (
              <Pill key={doc.id} tone="good">
                {doc.type}: {doc.name}
              </Pill>
            ))}
          </div>
        </Field>
      </div>
      <FormProblem errors={errors} />
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          {area ? "Send again" : "Send for verification"}
        </button>
      </div>
    </form>
  );
}
