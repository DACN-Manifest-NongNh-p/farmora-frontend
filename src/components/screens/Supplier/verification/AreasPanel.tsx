// B0.3–B0.4: the supplier's production areas, drafted here and sent with the identity from the last step.
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronRight, MapPin, Plus } from "lucide-react";
import { StatusPill } from "@/components/verification/VerificationKit";
import type { Area } from "@/lib/verification/types";
import { AreaEditor } from "./AreaEditor";

export function AreasPanel({ areas, onChange, onNext }: { areas: Area[]; onChange: (area: Area) => void; onNext: () => void }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const open = params.get("area");
  const highlight = params.get("check") === "1";
  const show = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("area", id);
    else next.delete("area");
    next.delete("check");
    const query = next.toString();
    navigate({ search: query ? `?${query}` : "", hash });
  };

  if (open) {
    const area = areas.find((item) => item.id === open);
    if (open === "new" || area) {
      return (
        <AreaEditor
          key={open}
          area={area}
          highlight={highlight}
          onBack={() => show(null)}
          onChange={(next) => {
            onChange(next);
            if (open === "new") show(next.id);
          }}
        />
      );
    }
  }

  const needs = areas.filter((area) => area.review.status === "NEEDS_ADDITIONAL_INFORMATION").length;
  return (
    <>
    <section className="ph-card vf-section">
      <header className="vf-section-head">
        <h2>
          <MapPin size={17} aria-hidden="true" /> Production areas
          {needs > 0 && <span className="ph-count-badge is-alert">{needs}</span>}
        </h2>
        <button type="button" className="ph-btn ph-btn--primary" onClick={() => show("new")}>
          <Plus size={15} /> Declare an area
        </button>
      </header>
      {areas.length === 0 ? (
        <p className="ph-empty">No production areas yet.</p>
      ) : (
        <ul className="vf-area-list">
          {areas.map((area) => {
            const crops = area.crops.map((crop) => crop.productName).filter((name, index, all) => all.indexOf(name) === index);
            return (
              <li key={area.id}>
                <button type="button" className="vf-area" onClick={() => show(area.id)}>
                  <h3>
                    {area.areaName} <small className="ph-muted">· {area.areaCode}</small>
                  </h3>
                  <span className="vf-area-side">
                    <StatusPill status={area.review.status} />
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>
                  <p>
                    {[area.ward, area.province].filter(Boolean).join(", ")} · {Number(area.totalAreaHa)} ha{crops.length > 0 && ` · ${crops.join(", ")}`}
                  </p>
                  {area.review.status === "NEEDS_ADDITIONAL_INFORMATION" && area.review.note && <p className="bf-error">{area.review.note}</p>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
    {areas.length > 0 && (
      <div className="vf-step-foot">
        <button type="button" className="ph-btn ph-btn--primary" onClick={onNext}>
          Continue <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
    )}
    </>
  );
}
