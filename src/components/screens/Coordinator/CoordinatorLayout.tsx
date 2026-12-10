// The coordinator's area, as the BRDs describe the role: verify suppliers, production areas and buyers
// (B0, B0-Buyer), monitor matching sessions (B3.3), keep the logistics partner directory (B5) and
// handle the cases the two sides raise during contract, transport, acceptance and settlement
// (B4, B6, B7, B8). The coordinator does not match trades or dispatch carriers.
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { ClipboardCheck, FileStack, GitCompareArrows, LayoutGrid, LifeBuoy, Truck } from "lucide-react";
import { AreaSidebar } from "./sections/AreaSidebar";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useStoredTheme } from "./data/theme";
import { isOpenRequest, useVerificationRequests } from "@/lib/verificationStore";
import { startFulfilmentClock, useFulfilmentState } from "@/lib/fulfilmentStore";
import type { Notice } from "@/components/notifications/NotificationBell";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./styles/Coordinator.css";

export const COORDINATOR_NAME = "Le Thu Ha";

export default function CoordinatorLayout() {
  const { theme, toggleTheme } = useStoredTheme("coordinator-theme");
  const location = useLocation();
  const requests = useVerificationRequests();
  const { cases } = useFulfilmentState();
  const openRequests = requests.filter(isOpenRequest);
  const openCases = cases.filter((item) => item.status === "OPEN");

  useEffect(() => startFulfilmentClock(), []);
  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  const notifications: Notice[] = [
    ...openRequests.map((item) => ({ id: `vr-${item.id}`, tone: "info" as const, title: `Verify: ${item.party}`, detail: item.title, link: { label: "Open", to: `/coordinator/verification?open=${item.id}` } })),
    ...openCases.map((item) => ({ id: `cs-${item.id}`, tone: "warning" as const, title: `${item.title} · ${item.txCode}`, detail: item.detail, link: { label: "Open case", to: `/coordinator/cases?open=${item.id}` } })),
  ];

  return (
    <div className="producer-home coordinator-area buyer-area" id="top" data-theme={theme}>
      <AreaSidebar
        home="/coordinator"
        roleLabel="Coordinator"
        fallbackName={COORDINATOR_NAME}
        theme={theme}
        onToggleTheme={toggleTheme}
        notifications={notifications}
        audience="COORDINATOR"
        pages={[
          { label: "Overview", to: "/coordinator", end: true, icon: LayoutGrid },
          { label: "Verification", to: "/coordinator/verification", icon: ClipboardCheck, count: openRequests.length },
          { label: "Matching sessions", to: "/coordinator/sessions", icon: GitCompareArrows },
          { label: "Transactions", to: "/coordinator/transactions", icon: FileStack },
          { label: "Cases", to: "/coordinator/cases", icon: LifeBuoy, count: openCases.length },
          { label: "Logistics directory", to: "/coordinator/logistics", icon: Truck },
        ]}
      />
      <div className="co-content">
        <Outlet />
      </div>
      <PartyDrawer viewer={{ area: "coordinator" }} />
    </div>
  );
}
