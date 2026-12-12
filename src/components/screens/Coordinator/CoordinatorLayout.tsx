// The coordinator's area: verify suppliers, production areas and buyers (B0, B0-Buyer). Same shell as the
// supplier and buyer areas: top bar, then the page.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { ClipboardCheck, House } from "lucide-react";
import { WorkspaceTopBar } from "@/components/workspace/WorkspaceTopBar";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { PATH_OF } from "@/lib/verification/api";
import { SUBJECT_LABEL } from "@/lib/verification/labels";
import { useOpenQueue } from "./verification/openQueue";
import type { Notice } from "@/components/notifications/NotificationBell";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "./styles/Coordinator.css";

export const COORDINATOR_NAME = "Coordinator";

export default function CoordinatorLayout() {
  const location = useLocation();
  const open = useOpenQueue();
  const waiting = open.filter((item) => item.status === "PENDING_VERIFICATION").length;

  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  const notices: Notice[] = open
    .filter((item) => item.status === "PENDING_VERIFICATION")
    .map((item) => ({
      id: `vr-${item.subjectType}-${item.subjectId}`,
      tone: "info" as const,
      title: `Verify: ${item.title}`,
      detail: SUBJECT_LABEL[item.subjectType],
      link: { label: "Open", to: `/coordinator/verification/${PATH_OF[item.subjectType]}/${encodeURIComponent(item.subjectId)}` },
    }));

  return (
    <div className="producer-home buyer-area" id="top">
      <WorkspaceTopBar
        area="coordinator"
        audience="COORDINATOR"
        roleLabel="Coordinator"
        notices={notices}
        pages={[
          { label: "Overview", to: "/coordinator", end: true, icon: House },
          { label: "Verification", to: "/coordinator/verification", icon: ClipboardCheck, count: waiting },
        ]}
        menu={[{ label: "Verification queue", to: "/coordinator/verification", icon: ClipboardCheck }]}
      />
      <Outlet />
      <PartyDrawer viewer={{ area: "coordinator" }} />
    </div>
  );
}
