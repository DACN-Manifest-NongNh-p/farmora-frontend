import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ShieldCheck, Sprout } from "lucide-react";
import logoImage from "@/assets/logo.png";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useAnnouncementNotices } from "@/components/notifications/announcements";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import { PartyDrawer } from "@/components/parties/PartyDrawer";
import { useMessageSimulation, useUnreadCount } from "@/lib/messageStore";
import { useVerificationRequests } from "@/lib/verificationStore";
import { startFulfilmentClock, useFulfilmentState, nextStep } from "@/lib/fulfilmentStore";
import { applyVerificationDecisions, dismissNotice, pendingActions, SELF, startSupplierClock, useSupplierData } from "./model/store";
import { SellingBanner } from "./ui";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Buyer/styles/BuyerFlow.css";
import "../Buyer/styles/BuyOrders.css";
import "@/components/lifecycle/TransactionLifecycle.css";
import "./Supplier.css";

function SupplierTopBar() {
  const announcements = useAnnouncementNotices("SUPPLIER");
  const unread = useUnreadCount(SELF);
  const data = useSupplierData();
  const pending = pendingActions(data);
  const { records } = useFulfilmentState();
  const txTurns = data.transactions.filter((tx) => records[tx.code] && nextStep(records[tx.code]).who === "SUPPLIER").length;
  const count = (value: number) =>
    value > 0 ? (
      <span className="ph-nav-count" aria-label={`${value} need you`}>
        {value}
      </span>
    ) : null;
  return (
    <header className="ph-topbar">
      <Link to="/supplier" className="ph-brand">
        <img src={logoImage} alt="" />
        <span>Farmora</span>
        <em>Supplier</em>
      </Link>
      <nav className="ph-nav" aria-label="Supplier pages">
        <NavLink to="/supplier" end>
          Home
        </NavLink>
        <NavLink to="/supplier/plans">Plans</NavLink>
        <NavLink to="/supplier/lots">Supply lots{count(pending.drafts.length)}</NavLink>
        <NavLink to="/supplier/sell-orders">Sell orders{count(pending.matches.length)}</NavLink>
        <NavLink to="/supplier/demands">Demands{count(pending.awards.length + pending.rounds.length)}</NavLink>
        <NavLink to="/supplier/auctions">Auctions{count(pending.toAllocate.length)}</NavLink>
        <NavLink to="/supplier/transactions">Transactions{count(txTurns)}</NavLink>
        <NavLink to="/supplier/messages">Messages{count(unread)}</NavLink>
      </nav>
      <div className="ph-account">
        <NotificationBell
          items={[...announcements.notices, ...data.notices]}
          onDismiss={(id) => {
            if (!announcements.dismiss(id)) dismissNotice(id);
          }}
        />
        <ProfileMenu
          area="supplier"
          roleLabel="Supplier"
          links={[
            { label: "Verification & production areas", to: "/supplier/verification", icon: ShieldCheck },
            { label: "Production plans", to: "/supplier/plans", icon: Sprout },
          ]}
        />
      </div>
    </header>
  );
}

/** Shell for all supplier pages: top bar, the selling gate, and the clocks that drive deadlines. */
export default function SupplierLayout() {
  const location = useLocation();
  const requests = useVerificationRequests();
  useMessageSimulation();

  useEffect(() => {
    startSupplierClock();
    startFulfilmentClock();
  }, []);

  // The coordinator decides in the shared queue (possibly in another tab); apply what was decided.
  useEffect(() => {
    applyVerificationDecisions(requests);
  }, [requests]);

  useEffect(() => {
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  return (
    <div className="producer-home buyer-area" id="top">
      <SupplierTopBar />
      <SellingBanner />
      <Outlet />
      <PartyDrawer viewer={{ area: "supplier", self: SELF }} />
    </div>
  );
}
