// B0 / B0-Buyer: the coordinator's review queue, longest waiting first.
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { RefreshCw, Search } from "lucide-react";
import { PageHead, Pill } from "../../Buyer/ui/parts";
import { Combobox } from "@/components/ui/Combobox";
import { LoadFailed, Loading, StatusPill } from "@/components/verification/VerificationKit";
import { coordinatorApi, PATH_OF, useResource } from "@/lib/verification/api";
import { BUSINESS_TYPE_LABEL, formatDay, formatWait, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { BusinessType, QueueItem, Status, SubjectType, SupplierType } from "@/lib/verification/types";
import { getKeycloakSubject } from "@/lib/keycloak";
import { useOpenQueue } from "./openQueue";

type View = "open" | "mine" | "waiting" | "done";
const STATUSES: Record<View, Status[]> = {
  open: ["PENDING_VERIFICATION", "UNDER_REVIEW"],
  mine: ["UNDER_REVIEW"],
  waiting: ["NEEDS_ADDITIONAL_INFORMATION"],
  done: ["VERIFIED", "REJECTED"],
};
const TYPES = [
  { value: "ALL", label: "All types" },
  { value: "SUPPLIER_IDENTITY", label: "Suppliers" },
  { value: "PRODUCTION_AREA", label: "Production areas" },
  { value: "BUYER", label: "Buyers" },
];
const TYPE_SHORT: Record<SubjectType, string> = { SUPPLIER_IDENTITY: "Supplier", PRODUCTION_AREA: "Area", BUYER: "Buyer" };

export const kindLabel = (item: Pick<QueueItem, "subjectType" | "kind">) =>
  item.subjectType === "SUPPLIER_IDENTITY"
    ? SUPPLIER_TYPE_LABEL[item.kind as SupplierType] ?? item.kind
    : item.subjectType === "BUYER"
      ? BUSINESS_TYPE_LABEL[item.kind as BusinessType] ?? item.kind
      : item.kind;

export function VerificationQueuePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = (params.get("view") as View) || "open";
  const type = (params.get("type") as SubjectType | "ALL") || "ALL";
  const [query, setQuery] = useState("");
  const open = useOpenQueue();
  const me = getKeycloakSubject();

  const list = useResource(
    () => coordinatorApi.queue({ type: type === "ALL" ? undefined : type, status: STATUSES[view], mine: view === "mine" }),
    [view, type],
  );
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase();
    const items = (list.data ?? []).filter((item) => !words || [item.title, item.ownerName, item.kind].some((value) => value?.toLowerCase().includes(words)));
    return view === "done" ? items : [...items].sort((a, b) => b.waitingHours - a.waitingHours);
  }, [list.data, query, view]);

  const mine = open.filter((item) => item.assignedCoordinatorId === me).length;
  const views: { id: View; label: string; count?: number }[] = [
    { id: "open", label: "To review", count: open.length },
    { id: "mine", label: "Mine", count: mine },
    { id: "waiting", label: "Waiting on party" },
    { id: "done", label: "Decided" },
  ];
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <main className="ph-main bf-page vf-page">
      <PageHead
        eyebrow="Verification"
        title="Review queue"
        actions={
          <button type="button" className="ph-btn ph-btn--icon" onClick={() => void list.reload()} aria-label="Refresh" title="Refresh">
            <RefreshCw size={16} />
          </button>
        }
      />

      <div className="vf-qbar">
        <div className="vf-qtabs" role="tablist" aria-label="Queue">
          {views.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={view === item.id} onClick={() => change("view", item.id)}>
              {item.label}
              {!!item.count && <span>{item.count}</span>}
            </button>
          ))}
        </div>
        <div className="vf-qtools">
          <div className="vf-qtype">
            <Combobox value={type} options={TYPES} searchable={false} ariaLabel="Type" onChange={(value) => change("type", value)} />
          </div>
          <div className="vf-search-input vf-qsearch">
            <Search size={15} aria-hidden="true" />
            <input type="search" value={query} placeholder="Search" aria-label="Search the queue" onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
      </div>

      <section className="ph-card vf-qcard">
        {list.error ? (
          <LoadFailed problem={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="ph-empty">Nothing here.</p>
        ) : (
          <table className="vf-queue">
            <thead>
              <tr>
                <th>Request</th>
                <th>Type</th>
                <th className="vf-col-optional">From</th>
                <th>{view === "done" ? "Submitted" : "Waiting"}</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const to = `/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}`;
                return (
                  <tr
                    key={`${item.subjectType}-${item.subjectId}`}
                    tabIndex={0}
                    onClick={() => navigate(to)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") navigate(to);
                    }}
                  >
                    <td>
                      <strong>{item.title || "Untitled"}</strong>
                    </td>
                    <td>
                      <span className="vf-qkind">{TYPE_SHORT[item.subjectType]}</span>
                    </td>
                    <td className="vf-col-optional ph-muted">{item.ownerName ?? "—"}</td>
                    <td className="vf-wait">{view === "done" ? formatDay(item.submittedAt) : formatWait(item.waitingHours)}</td>
                    <td>
                      <span className="vf-qstatus">
                        <StatusPill status={item.status} />
                        {item.assignedCoordinatorId === me && <Pill tone="info">You</Pill>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
