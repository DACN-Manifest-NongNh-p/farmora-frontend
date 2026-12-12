// B0: the supplier's identity and production areas, filled in two steps and sent to a coordinator together
// from the third. Each part is then verified on its own; selling opens with the identity and one area verified.
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Check, Lock, Send } from "lucide-react";
import { PageHead, Pill } from "../Buyer/ui/parts";
import { LoadFailed, Loading, ServerProblem } from "@/components/verification/VerificationKit";
import { refreshSummary, supplierApi, useAction, useResource } from "@/lib/verification/api";
import type { Area, SupplierProfile } from "@/lib/verification/types";
import { syncVerification } from "./model/store";
import { IdentityPanel } from "./verification/IdentityPanel";
import { AreasPanel } from "./verification/AreasPanel";
import { areaMissing, identityMissing, submission, SubmitPanel } from "./verification/SubmitPanel";

type Tab = "identity" | "areas" | "submit";

export default function VerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const profile = useResource(() => supplierApi.profile());
  const areas = useResource(() => supplierApi.areas());
  const action = useAction();

  useEffect(() => {
    if (profile.data || areas.data) syncVerification(profile.data, areas.data);
  }, [profile.data, areas.data]);

  const identity = profile.data?.review.status ?? "NOT_SUBMITTED";
  const verified = identity === "VERIFIED";
  const list = areas.data ?? [];
  const verifiedAreas = list.filter((area) => area.review.status === "VERIFIED").length;
  const selling = verified && verifiedAreas > 0;
  const started = !!profile.data?.supplierType;
  const state = profile.data ? submission(profile.data, list) : null;
  const fromHash = location.hash === "#areas" ? "areas" : location.hash === "#submit" ? "submit" : location.hash === "#identity" ? "identity" : null;
  const tab: Tab = started ? (fromHash ?? (identity === "NOT_SUBMITTED" && list.length === 0 ? "identity" : "submit")) : "identity";
  const highlight = params.get("check") === "1";
  const go = (next: Tab, query = "") => navigate({ hash: next, search: query }, { replace: true });

  const identityDone = !!profile.data && identityMissing(profile.data).length === 0;
  const areasDone = list.length > 0 && list.every((area) => areaMissing(area).length === 0);

  const onProfile = (next: SupplierProfile) => {
    profile.replace(next);
    void refreshSummary();
  };
  const onArea = (next: Area) => {
    areas.replace((current) => {
      const rest = (current ?? []).filter((item) => item.id !== next.id);
      return [next, ...rest].sort((a, b) => a.areaCode.localeCompare(b.areaCode));
    });
    void refreshSummary();
  };
  const submit = async () => {
    const result = await action.run("submit", () => supplierApi.submitAll());
    if (!result) return;
    profile.replace(result.profile);
    areas.replace(result.areas);
    void refreshSummary();
  };

  if (profile.error && !profile.data) return <main className="ph-main bf-page"><LoadFailed problem={profile.error} onRetry={profile.reload} /></main>;

  const head =
    tab === "submit" && state && !state.nothing ? (
      <div className="vf-head-actions">
        <button type="button" className="ph-btn ph-btn--primary" disabled={!state.ready || !!action.busy} onClick={() => void submit()}>
          <Send size={15} aria-hidden="true" /> {action.busy === "submit" ? "Submitting…" : identity === "NOT_SUBMITTED" ? "Submit for verification" : "Submit again"}
        </button>
      </div>
    ) : tab === "identity" ? (
      <div ref={setSlot} className="vf-head-slot" />
    ) : selling ? (
      <Pill tone="good">
        <BadgeCheck size={13} /> Ready to sell
      </Pill>
    ) : undefined;

  return (
    <main className="ph-main bf-page vf-page">
      <PageHead eyebrow="Verification" title={selling ? "Ready to sell" : "Get ready to sell"} actions={head} />

      <nav className="vf-steps" aria-label="Steps">
        <ol>
          <li className={tab === "identity" ? "is-current" : identityDone ? "is-done" : ""}>
            <button type="button" aria-current={tab === "identity" ? "step" : undefined} onClick={() => go("identity")}>
              <span className="vf-step-mark">{identityDone && tab !== "identity" ? <Check size={13} /> : 1}</span>
              Identity
            </button>
          </li>
          <li className={!started ? "is-locked" : tab === "areas" ? "is-current" : areasDone ? "is-done" : ""}>
            <button type="button" disabled={!started} aria-current={tab === "areas" ? "step" : undefined} onClick={() => go("areas")}>
              <span className="vf-step-mark">{!started ? <Lock size={12} /> : areasDone && tab !== "areas" ? <Check size={13} /> : 2}</span>
              Production areas
              {list.length > 0 && <small>{list.length}</small>}
            </button>
          </li>
          <li className={!started ? "is-locked" : tab === "submit" ? "is-current" : state?.nothing ? "is-done" : ""}>
            <button type="button" disabled={!started} aria-current={tab === "submit" ? "step" : undefined} onClick={() => go("submit")}>
              <span className="vf-step-mark">{!started ? <Lock size={12} /> : state?.nothing && tab !== "submit" ? <Check size={13} /> : 3}</span>
              Review & submit
            </button>
          </li>
        </ol>
      </nav>

      {tab === "identity" ? (
        profile.loading && !profile.data ? (
          <Loading />
        ) : (
          profile.data && <IdentityPanel key={highlight ? "check" : "edit"} profile={profile.data} onChange={onProfile} actionsSlot={slot} highlight={highlight} onNext={() => go("areas", list.length === 0 ? "?area=new" : "")} />
        )
      ) : areas.error && !areas.data ? (
        <LoadFailed problem={areas.error} onRetry={areas.reload} />
      ) : areas.loading && !areas.data ? (
        <Loading />
      ) : tab === "areas" ? (
        <AreasPanel areas={list} onChange={onArea} onNext={() => go("submit")} />
      ) : (
        profile.data && (
          <>
            <ServerProblem problem={action.problem} />
            <SubmitPanel
              profile={profile.data}
              areas={list}
              onOpenIdentity={() => go("identity", "?check=1")}
              onOpenArea={(id) => go("areas", `?area=${id}&check=1`)}
              onAddArea={() => go("areas", "?area=new")}
            />
          </>
        )
      )}
    </main>
  );
}
