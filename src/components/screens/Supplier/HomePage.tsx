// What waits for the supplier today, across B0 → B8, and where the lots stand.
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Gavel, ListOrdered, Megaphone, PackagePlus, ShieldCheck, Sprout, Truck } from "lucide-react";
import { nextStep, useFulfilmentState } from "@/lib/fulfilmentStore";
import { MessagesPage } from "@/components/messages/MessagesPage";
import { PageHead, Pill } from "../Buyer/ui/parts";
import { kg, vnd } from "../Buyer/ui/format";
import { lotAvailable, pendingActions, SELF, sellingBlockers, useSupplierData, verifiedAreas } from "./model/store";
import { LOT_LABEL, LOT_TONE, useTxStatus } from "./labels";
import { TRANSACTION_LABEL } from "../Buyer/model/catalog";

export default function SupplierHome() {
  const data = useSupplierData();
  const pending = pendingActions(data);
  const { records } = useFulfilmentState();
  const status = useTxStatus();
  const blockers = sellingBlockers(data);
  const txTurns = data.transactions.filter((tx) => records[tx.code] && nextStep(records[tx.code]).who === "SUPPLIER");
  const live = data.lots.filter((lot) => ["PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED"].includes(lot.status));
  const open = data.transactions.filter((tx) => status(tx) !== "COMPLETED" && status(tx) !== "CANCELLED");

  const todo: { icon: typeof Gavel; text: string; to: string }[] = [
    ...(pending.identity ? [{ icon: ShieldCheck, text: data.profile.status === "NOT_SUBMITTED" ? "Submit your identity for verification" : "The coordinator asked for more information on your identity", to: "/supplier/verification" }] : []),
    ...pending.areas.map((area) => ({ icon: ShieldCheck, text: `${area.code}: the coordinator asked for more information`, to: "/supplier/verification#areas" })),
    ...pending.matches.map((match) => ({ icon: ListOrdered, text: `Confirm match ${match.code}: ${kg(match.quantity)} to ${match.buyer}`, to: "/supplier/sell-orders?tab=results" })),
    ...pending.awards.map((proposal) => ({ icon: Megaphone, text: `Confirm the award on ${proposal.demandCode}`, to: `/supplier/demands/${proposal.demandCode}` })),
    ...pending.rounds.map((proposal) => ({ icon: Megaphone, text: `Answer the buyer's terms on ${proposal.demandCode}`, to: `/supplier/demands/${proposal.demandCode}` })),
    ...pending.toAllocate.map((auction) => ({ icon: Gavel, text: `Choose winning bids for ${auction.code}`, to: `/supplier/auctions/${auction.code}` })),
    ...txTurns.map((tx) => ({ icon: Truck, text: `${tx.code}: ${nextStep(records[tx.code]).text}`, to: `/supplier/transactions/${tx.code}` })),
    ...pending.drafts.map((lot) => ({ icon: PackagePlus, text: `Finish and publish draft lot ${lot.code}`, to: `/supplier/lots/${lot.code}` })),
  ];

  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow={SELF}
        title="Today"
        summary={`${todo.length} thing${todo.length === 1 ? "" : "s"} need you · ${live.length} lots on the market · ${open.length} transactions in progress`}
        actions={
          <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
            <PackagePlus size={15} /> New supply lot
          </Link>
        }
      />

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <h2>Needs you</h2>
            {todo.length === 0 ? (
              <p className="ph-empty">
                <CheckCircle2 size={16} /> Nothing waits for you.
              </p>
            ) : (
              <ul className="sp-todo">
                {todo.map((item) => (
                  <li key={item.text}>
                    <Link to={item.to}>
                      <item.icon size={16} aria-hidden="true" /> <span>{item.text}</span> <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ph-card bf-section">
            <h2>Supply lots on the market</h2>
            {live.length === 0 ? (
              <p className="ph-empty">No published lots. Create one from a production plan.</p>
            ) : (
              <table className="at-table">
                <thead>
                  <tr>
                    <th>Lot</th>
                    <th className="at-num">Free</th>
                    <th className="at-num">Reserved</th>
                    <th className="at-num">In transactions</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {live.map((lot) => (
                    <tr key={lot.code}>
                      <td>
                        <Link to={`/supplier/lots/${lot.code}`} className="at-product">
                          <strong>{lot.code}</strong>
                          <span>
                            {lot.crop} · {lot.variety} · Grade {lot.grade}
                          </span>
                        </Link>
                      </td>
                      <td className="at-num">{kg(lotAvailable(lot))}</td>
                      <td className="at-num">{kg(lot.reserved)}</td>
                      <td className="at-num">{kg(lot.inTransaction)}</td>
                      <td>
                        <Pill tone={LOT_TONE[lot.status]}>{LOT_LABEL[lot.status]}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>Your setup</h2>
            <ul className="sp-setup">
              <li className={data.profile.status === "VERIFIED" ? "is-done" : undefined}>
                <ShieldCheck size={15} /> Identity: {data.profile.status === "VERIFIED" ? "verified" : "not verified"}
              </li>
              <li className={verifiedAreas(data).length ? "is-done" : undefined}>
                <ShieldCheck size={15} /> Production areas: {verifiedAreas(data).length} of {data.areas.length} verified
              </li>
              <li className={data.plans.length ? "is-done" : undefined}>
                <Sprout size={15} /> Production plans: {data.plans.length}
              </li>
            </ul>
            {blockers.length > 0 && (
              <Link to="/supplier/verification" className="ph-btn">
                Finish verification
              </Link>
            )}
          </section>
          <section className="ph-card">
            <h2>Transactions</h2>
            {open.length === 0 ? (
              <p className="ph-muted">None in progress.</p>
            ) : (
              <ul className="sp-tx">
                {open.slice(0, 5).map((tx) => (
                  <li key={tx.code}>
                    <Link to={`/supplier/transactions/${tx.code}`}>
                      <strong>{tx.code}</strong> · {kg(tx.quantity)} to {tx.buyer}
                    </Link>
                    <small>
                      {TRANSACTION_LABEL[status(tx)]} · {vnd(tx.total)}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}

export function SupplierMessagesPage() {
  return <MessagesPage area="supplier" self={SELF} />;
}
