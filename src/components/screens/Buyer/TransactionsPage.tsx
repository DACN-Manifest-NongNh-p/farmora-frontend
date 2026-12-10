// B3 output: every result both sides confirmed becomes a Transaction, whatever the mechanism
// (FR-B3-08). It then goes through term sheet and contract (B4), transportation (B5), tracking (B6),
// acceptance (B7) and settlement and payment (B8). Farmora records the state of each step; it never
// takes or moves money (BR-B3-07).
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { ensureFulfilment, nextStep, presetFor, transactionStatus, useFulfilmentState } from "@/lib/fulfilmentStore";
import { TransactionLifecycle } from "@/components/lifecycle/TransactionLifecycle";
import { TransactionDemo } from "../LandingPage/sections/Demos";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { PartyLink } from "@/components/parties/PartyLink";
import { MECHANISM_LABEL, TRANSACTION_LABEL } from "./model/catalog";
import { mechanismPath, SELF, useBuyerData } from "./model/store";
import { formatDateTime } from "./model/time";
import type { Mechanism, Transaction, TransactionStatus } from "./model/types";
import { Facts, PageHead, Pill, Tabs } from "./ui/parts";
import { kg, perKg, vnd } from "./ui/format";
import { TRANSACTION_TONE } from "./ui/tones";
import { MiniSteps } from "./ui/MiniSteps";

const FLOW = ["Confirmed", "Term sheet", "Contract", "Active", "Completed"];
const FLOW_STEP: Record<TransactionStatus, number> = { CONFIRMED: 0, PENDING_TERM_SHEET: 1, PENDING_CONTRACT: 2, ACTIVE: 3, COMPLETED: 5, CANCELLED: 0 };

const open = (tx: Transaction) =>
  ensureFulfilment({ code: tx.code, mechanism: tx.mechanism, buyer: SELF, supplier: tx.supplier, lotCode: tx.lotCode, crop: tx.crop, variety: tx.variety, quantity: tx.quantity, price: tx.price, deliveryTerms: tx.deliveryTerms, createdAt: tx.createdAt }, "BUYER", presetFor(tx.status));

/** The status follows the term sheet, contract and fulfilment once they exist. */
function useStatus() {
  const { records } = useFulfilmentState();
  return (tx: Transaction): TransactionStatus => (records[tx.code] ? transactionStatus(records[tx.code]) : tx.status);
}

export function TransactionsPage() {
  const data = useBuyerData();
  const status = useStatus();
  const { records } = useFulfilmentState();
  useEffect(() => data.transactions.forEach(open), [data.transactions]);
  const [params, setParams] = useSearchParams();
  const filter = (params.get("via") ?? "all") as Mechanism | "all";
  const rows = data.transactions.filter((item) => filter === "all" || item.mechanism === filter).sort((a, b) => b.createdAt - a.createdAt);
  const count = (mechanism: Mechanism) => data.transactions.filter((item) => item.mechanism === mechanism).length;
  const inProgress = data.transactions.filter((item) => status(item) !== "COMPLETED" && status(item) !== "CANCELLED");

  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Transactions"
        title="Confirmed trades"
        summary={`${inProgress.length} in progress · ${vnd(inProgress.reduce((sum, item) => sum + item.total, 0))}`}
        demo={<TransactionDemo />}
        help="Every result you and the supplier both confirmed becomes a transaction, whatever the channel. The supplier completes the term sheet, you review it, both confirm the contract, agree the transport, record the delivery and acceptance, then confirm the settlement and declare payments. Money is paid outside Farmora."
      />
      <section className="ph-card bo-panel">
        <Tabs
          panel
          label="Mechanism"
          value={filter}
          onChange={(id) => setParams(id === "all" ? {} : { via: id }, { replace: true })}
          tabs={[
            { id: "all", label: "All", count: data.transactions.length },
            { id: "ORDER_MATCHING", label: MECHANISM_LABEL.ORDER_MATCHING, count: count("ORDER_MATCHING") },
            { id: "BUYER_LED_PROCUREMENT", label: MECHANISM_LABEL.BUYER_LED_PROCUREMENT, count: count("BUYER_LED_PROCUREMENT") },
            { id: "SUPPLIER_LED_AUCTION", label: MECHANISM_LABEL.SUPPLIER_LED_AUCTION, count: count("SUPPLIER_LED_AUCTION") },
          ]}
        />
        {rows.length === 0 ? (
          <p className="ph-empty">No transactions yet. They appear when a match result, an award or an auction result is confirmed by both sides.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Trade</th>
                  <th>Supplier</th>
                  <th className="at-num">Value</th>
                  <th>Progress</th>
                  <th aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const step = FLOW_STEP[status(item)];
                  const next = records[item.code] ? nextStep(records[item.code]) : null;
                  return (
                    <tr key={item.code}>
                      <td>
                        <Link to={`/buyer/transactions/${item.code}`} className="at-product">
                          <strong>
                            {kg(item.quantity)} {item.crop.toLowerCase()}
                          </strong>
                          <span>
                            {item.variety} · {perKg(item.price)} · {MECHANISM_LABEL[item.mechanism]}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{item.supplier}</td>
                      <td className="at-num">
                        <strong>{vnd(item.total)}</strong>
                      </td>
                      <td>
                        <MiniSteps steps={FLOW} current={step} tone={status(item) === "CANCELLED" ? "stopped" : status(item) === "COMPLETED" ? "done" : next?.who === "BUYER" ? "attention" : "normal"} />
                      </td>
                      <td className="at-action">
                        <Link to={`/buyer/transactions/${item.code}`} className={next?.who === "BUYER" ? "ph-btn ph-btn--primary" : "ph-btn"} title={next?.text}>
                          {next?.who === "BUYER" ? "Your turn" : "View"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export function TransactionDetailPage() {
  const { code } = useParams();
  const data = useBuyerData();
  const status = useStatus();
  const item = data.transactions.find((entry) => entry.code === code);
  useEffect(() => {
    if (item) open(item);
  }, [item]);
  if (!item) {
    return (
      <main className="ph-main">
        <Link to="/buyer/transactions" className="ph-back">
          <ArrowLeft size={16} /> Transactions
        </Link>
        <p className="ph-empty">Transaction {code} was not found.</p>
      </main>
    );
  }
  const sourceLabel = item.mechanism === "BUYER_LED_PROCUREMENT" ? "Award allocation" : item.mechanism === "SUPPLIER_LED_AUCTION" ? "Auction allocation" : "Match result";

  return (
    <main className="ph-main bf-page">
      <Link to="/buyer/transactions" className="ph-back">
        <ArrowLeft size={16} /> Transactions
      </Link>
      <PageHead
        eyebrow={`Transaction ${item.code}`}
        title={`${kg(item.quantity)} ${item.crop.toLowerCase()} · ${item.variety}`}
        summary={
          <>
            From <PartyLink name={item.supplier} role="supplier" /> via {MECHANISM_LABEL[item.mechanism].toLowerCase()}
          </>
        }
        actions={<Pill tone={TRANSACTION_TONE[status(item)]}>{TRANSACTION_LABEL[status(item)]}</Pill>}
      />
      <div className="bf-columns">
        <div className="bf-col-main">
          <TransactionLifecycle code={item.code} side="BUYER" />
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>Where it came from</h2>
            <Facts
              items={[
                ["Mechanism", MECHANISM_LABEL[item.mechanism]],
                [sourceLabel, item.sourceRef],
                ["From", <Link key="src" to={mechanismPath(item.mechanism, item.sourceParent)}>{item.sourceParent}</Link>],
                ["You confirmed", formatDateTime(item.buyerConfirmedAt)],
                ["Supplier confirmed", formatDateTime(item.supplierConfirmedAt)],
                ["Created", formatDateTime(item.createdAt)],
              ]}
            />
            <h2>Confirmed terms</h2>
            <Facts
              items={[
                ["Quantity", kg(item.quantity)],
                ["Price", perKg(item.price)],
                ["Total value", vnd(item.total)],
                ["Quality", item.qualityTerms],
                ["Delivery", item.deliveryTerms],
                ["Other terms", item.additionalTerms],
                ["Supply lot", <Link key="lot" to={`/buyer/market/${item.lotCode}`}>{item.lotCode}</Link>],
              ]}
            />
          </section>
        </aside>
      </div>
    </main>
  );
}

export default TransactionsPage;
