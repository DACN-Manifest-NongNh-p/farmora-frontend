import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { House, ShieldCheck } from "lucide-react";
import { WorkspaceTopBar } from "@/components/workspace/WorkspaceTopBar";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation } from "@/lib/messageStore";
import { supplierApi } from "@/lib/verification/api";
import { startFulfilmentClock } from "@/lib/fulfilmentStore";
import { syncVerification, SELF, startSupplierClock } from "./model/store";
import { SellingBanner } from "./ui";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./Supplier.css";

function SupplierTopBar() {
  return (
    <WorkspaceTopBar
      area="supplier"
      audience="SUPPLIER"
      roleLabel="Supplier"
      pages={[
        { label: "Home", to: "/supplier", end: true, icon: House },
        { label: "Verification", to: "/supplier/verification", icon: ShieldCheck },
      ]}
      menu={[{ label: "Verification & production areas", to: "/supplier/verification", icon: ShieldCheck }]}
    />
  );
}

/** Shell for all supplier pages: top bar, the selling gate, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
  useMessageSimulation();

  useEffect(() => {
    startSupplierClock();
    startFulfilmentClock();
  }, []);

  // Verification lives on the backend: copy where it stands into the supplier store on every visit.
  useEffect(() => {
    let live = true;
    Promise.allSettled([supplierApi.profile(), supplierApi.areas()]).then(([profile, areas]) => {
      if (!live) return;
      syncVerification(profile.status === "fulfilled" ? profile.value : null, areas.status === "fulfilled" ? areas.value : null);
    });
    return () => {
      live = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  return (
    <div className="producer-home buyer-area" id="top">
      <SupplierTopBar />
      {!location.pathname.startsWith("/supplier/verification") && <SellingBanner />}
      <Outlet />
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}
