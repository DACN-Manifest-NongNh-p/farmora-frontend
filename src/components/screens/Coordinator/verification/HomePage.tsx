// The coordinator's start page: what waits in the verification queue, and the requests to pick up next.
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ClipboardCheck, Clock, UserCheck } from "lucide-react";
import { PageHead } from "../../Buyer/ui/parts";
import { StatusPill } from "@/components/verification/VerificationKit";
import { PATH_OF } from "@/lib/verification/api";
import { formatWait, SUBJECT_LABEL } from "@/lib/verification/labels";
import { getKeycloakSubject } from "@/lib/keycloak";
import { useOpenQueue } from "./openQueue";
import { kindLabel } from "./QueuePage";

export function CoordinatorHome() {
  const open = useOpenQueue();
  const me = getKeycloakSubject();
  const waiting = open.filter((item) => item.status === "PENDING_VERIFICATION");
  const mine = open.filter((item) => item.status === "UNDER_REVIEW" && item.assignedCoordinatorId === me);
  const next = [...mine, ...[...waiting].sort((a, b) => b.waitingHours - a.waitingHours)].slice(0, 8);
  const tiles = [
    { icon: ClipboardCheck, label: "Waiting for review", value: waiting.length, to: "/coordinator/verification" },
    { icon: UserCheck, label: "In review by you", value: mine.length, to: "/coordinator/verification" },
  ];

  return (
    <main className="ph-main bf-page vf-page">
      <PageHead
        eyebrow="Coordinator"
        title="Overview"
        actions={
          <Link to="/coordinator/verification" className="ph-btn ph-btn--primary">
            Open the queue <ArrowRight size={15} aria-hidden="true" />
          </Link>
        }
      />

      <section className="vf-tiles">
        {tiles.map((tile) => (
          <Link key={tile.label} to={tile.to} className="ph-card vf-tile">
            <span className="vf-tile-icon" aria-hidden="true">
              <tile.icon size={18} />
            </span>
            <strong>{tile.value}</strong>
            <span>{tile.label}</span>
          </Link>
        ))}
      </section>

      <section className="ph-card vf-section">
        <header className="vf-section-head">
          <h2>Up next</h2>
        </header>
        {next.length === 0 ? (
          <p className="ph-empty">
            <CheckCircle2 size={16} aria-hidden="true" /> Nothing waits.
          </p>
        ) : (
          <ul className="vf-sum">
            {next.map((item) => (
              <li key={`${item.subjectType}-${item.subjectId}`}>
                <Link to={`/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}`} className="vf-sum-row">
                  <span className="vf-sum-text">
                    <strong>{item.title}</strong>
                    <small className="vf-sum-meta">
                      {SUBJECT_LABEL[item.subjectType]} · {kindLabel(item)}
                    </small>
                  </span>
                  <span className="vf-sum-wait">
                    <Clock size={13} aria-hidden="true" /> {formatWait(item.waitingHours)}
                  </span>
                  <StatusPill status={item.status} />
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
