// Every result both sides confirmed is a transaction (FR-B3-08). From here it goes through term sheet
// and contract (B4), transportation (B5), tracking (B6), acceptance (B7) and settlement and payment
// (B8), shown by the shared lifecycle.
import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ensureFulfilment, nextStep, presetFor, useFulfilmentState } from "@/lib/fulfilmentStore";
import { TransactionLifecycle } from "@/components/lifecycle/TransactionLifecycle";
import { Facts, PageHead, Pill } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { MECHANISM_LABEL, TRANSACTION_LABEL } from "../Buyer/model/catalog";
import { formatDateTime } from "../Buyer/model/time";
import { TRANSACTION_TONE } from "../Buyer/ui/tones";
import { SELF, useSupplierData } from "./model/store";
import type { SupplierTransaction } from "./model/types";
import { useTxStatus } from "./labels";

const open = (tx: SupplierTransaction) =>
  ensureFulfilment({ code: tx.code, mechanism: tx.mechanism, buyer: tx.buyer, supplier: SELF, lotCode: tx.lotCode, crop: tx.crop, variety: tx.variety, quantity: tx.quantity, price: tx.price, deliveryTerms: tx.deliveryTerms, createdAt: tx.createdAt }, "SUPPLIER", presetFor(tx.status));

const sourcePath = (tx: SupplierTransaction) => (tx.mechanism === "BUYER_LED_PROCUREMENT" ? `/supplier/demands/${tx.sourceParent}` : tx.mechanism === "SUPPLIER_LED_AUCTION" ? `/supplier/auctions/${tx.sourceParent}` : "/supplier/sell-orders?tab=results");

export function TransactionsPage() {
  const data = useSupplierData();
  const { records } = useFulfilmentState();
  const status = useTxStatus();
  useEffect(() => data.transactions.forEach(open), [data.transactions]);
  const rows = [...data.transactions].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Transactions"
        title="Confirmed trades"
        summary={`${rows.filter((tx) => status(tx) !== "COMPLETED").length} in progress`}
        help="Each confirmed result becomes a transaction. You complete the term sheet, both sides confirm the contract, agree how the goods travel, record the shipment, the buyer accepts the delivery, and the settlement and payments are confirmed. Money is paid outside Farmora."
      />
      <section className="ph-card bo-panel">
        {rows.length === 0 ? (
          <p className="ph-empty">No transactions yet.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Trade</th>
                  <th>Buyer</th>
                  <th className="at-num">Value</th>
                  <th>Status</th>
                  <th>Next</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => {
                  const record = records[tx.code];
                  const step = record ? nextStep(record) : null;
                  return (
                    <tr key={tx.code}>
                      <td>
                        <Link to={`/supplier/transactions/${tx.code}`} className="at-product">
                          <strong>
                            {tx.code} · {kg(tx.quantity)} {tx.crop.toLowerCase()}
                          </strong>
                          <span>
                            {tx.variety} · {perKg(tx.price)} · {MECHANISM_LABEL[tx.mechanism]}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{tx.buyer}</td>
                      <td className="at-num">{vnd(tx.total)}</td>
                      <td>
                        <Pill tone={TRANSACTION_TONE[status(tx)]}>{TRANSACTION_LABEL[status(tx)]}</Pill>
                      </td>
                      <td className="at-plain">{step && (step.who === "SUPPLIER" ? <strong>{step.text}</strong> : step.text)}</td>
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
  const data = useSupplierData();
  const status = useTxStatus();
  const tx = data.transactions.find((item) => item.code === code);
  useEffect(() => {
    if (tx) open(tx);
  }, [tx]);
  if (!tx) {
    return (
      <main className="ph-main">
        <Link to="/supplier/transactions" className="ph-back">
          <ArrowLeft size={16} /> Transactions
        </Link>
        <p className="ph-empty">Transaction {code} was not found.</p>
      </main>
    );
  }
  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/transactions" className="ph-back">
        <ArrowLeft size={16} /> Transactions
      </Link>
      <PageHead
        eyebrow={`Transaction ${tx.code}`}
        title={`${kg(tx.quantity)} ${tx.crop.toLowerCase()} · ${tx.variety}`}
        summary={`To ${tx.buyer} via ${MECHANISM_LABEL[tx.mechanism].toLowerCase()} · ${vnd(tx.total)}`}
        actions={<Pill tone={TRANSACTION_TONE[status(tx)]}>{TRANSACTION_LABEL[status(tx)]}</Pill>}
      />
      <div className="bf-columns">
        <div className="bf-col-main">
          <TransactionLifecycle code={tx.code} side="SUPPLIER" />
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>Where it came from</h2>
            <Facts
              items={[
                ["Mechanism", MECHANISM_LABEL[tx.mechanism]],
                ["Source", tx.sourceRef],
                ["From", <Link key="s" to={sourcePath(tx)}>{tx.sourceParent}</Link>],
                ["Supply lot", <Link key="l" to={`/supplier/lots/${tx.lotCode}`}>{tx.lotCode}</Link>],
                ["Quantity", kg(tx.quantity)],
                ["Price", perKg(tx.price)],
                ["Delivery", tx.deliveryTerms],
                ["Created", formatDateTime(tx.createdAt)],
              ]}
            />
          </section>
        </aside>
      </div>
    </main>
  );
}
