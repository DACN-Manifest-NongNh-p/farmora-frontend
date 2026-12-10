// B3.3 order matching, supplier side: sell orders from a lot go into the book; three sessions a day
// match them with buy orders at one clearing price per group. Each match result must be confirmed by
// both sides within the confirmation window; then it becomes a transaction.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, Plus, Zap } from "lucide-react";
import { useNow } from "@/components/orders/useNow";
import { Field, PageHead, Pill, ReasonDialog, Tabs, TimeLeft } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { MATCH_LABEL, ORDER_LABEL, SESSION_TYPE_LABEL } from "../Buyer/model/catalog";
import { addDays, formatDate, formatTime, todayIso } from "../Buyer/model/time";
import { MATCH_TONE, ORDER_TONE } from "../Buyer/ui/tones";
import { RULES } from "@/lib/site";
import { cancelSellOrder, confirmMatch, demoMatchNow, lotAvailable, lotTradable, placeSellOrder, rejectMatch, sellLocked, upcomingSlot, useSupplierData, type SellDraft } from "./model/store";
import { FormProblem, SellingGate } from "./ui";

export default function SellOrdersPage() {
  const data = useSupplierData();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "orders") as "orders" | "results";
  const [placing, setPlacing] = useState(!!params.get("lot"));
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [problem, setProblem] = useState<Record<string, string>>({});
  const now = useNow(1000);
  const slot = upcomingSlot(now);
  const waiting = data.matches.filter((match) => match.supplier === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status));

  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Order matching"
        title="Sell orders"
        summary={`${data.sellOrders.filter((order) => ["OPEN", "PARTIALLY_FILLED"].includes(order.status)).length} in the book · ${waiting.length} results to confirm`}
        help={`Place a sell order from a published lot with the lowest price you accept. At each session (morning, midday, afternoon) orders placed before the cut-off are matched with buy orders at one price per product, grade and zone. Confirm each result within ${RULES.confirmationHours} h; when the buyer confirms too it becomes a transaction.`}
        actions={
          !placing ? (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setPlacing(true)}>
              <Plus size={15} /> New sell order
            </button>
          ) : undefined
        }
      />
      <section className="ph-card bf-sessions">
        <div className="bf-sessions-next">
          <CalendarClock size={18} aria-hidden="true" />
          <p>
            <strong>
              {SESSION_TYPE_LABEL[slot.type]} session {formatTime(slot.scheduled)}
              {slot.date !== todayIso() && " tomorrow"}
            </strong>
            <span>{now >= slot.cutoff ? <>Book closed, matching at {formatTime(slot.scheduled)}</> : <>Book closes in <TimeLeft until={slot.cutoff} /></>}</span>
          </p>
          <button type="button" className="ph-btn" onClick={() => demoMatchNow()} title="Demo: run a matching session now">
            <Zap size={14} /> Run a session now (demo)
          </button>
        </div>
      </section>
      {placing && <SellForm lotCode={params.get("lot") ?? ""} onDone={() => setPlacing(false)} />}

      <section className="ph-card bo-panel">
        <Tabs
          panel
          label="View"
          value={tab}
          onChange={(id) => setParams(id === "orders" ? {} : { tab: id }, { replace: true })}
          tabs={[
            { id: "orders", label: "Sell orders", count: data.sellOrders.length },
            { id: "results", label: "Match results", count: waiting.length, alert: true },
          ]}
        />
        <FormProblem errors={problem} />
        {tab === "orders" ? (
          data.sellOrders.length === 0 ? (
            <p className="ph-empty">No sell orders yet.</p>
          ) : (
            <div className="ph-table-scroll">
              <table className="at-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th className="at-num">Remaining</th>
                    <th className="at-num">Min price</th>
                    <th>Window</th>
                    <th>Status</th>
                    <th aria-label="Action" />
                  </tr>
                </thead>
                <tbody>
                  {data.sellOrders.map((order) => (
                    <tr key={order.code}>
                      <td className="at-product">
                        <strong>{order.code}</strong>
                        <span>
                          {order.crop} · {order.variety} · Grade {order.grade} · <Link to={`/supplier/lots/${order.lotCode}`}>{order.lotCode}</Link>
                        </span>
                      </td>
                      <td className="at-num">
                        {kg(order.remaining)} <small>of {kg(order.offered)}</small>
                      </td>
                      <td className="at-num">{perKg(order.minPrice)}</td>
                      <td className="at-plain">
                        {formatDate(order.availableFrom, false)} – {formatDate(order.availableUntil, false)} · {order.timeInForce === "GTC" ? `until ${order.validUntil}` : "this session"}
                      </td>
                      <td>
                        <Pill tone={ORDER_TONE[order.status]}>{ORDER_LABEL[order.status]}</Pill>
                      </td>
                      <td className="at-action">
                        {["OPEN", "PARTIALLY_FILLED"].includes(order.status) && (
                          <button
                            type="button"
                            className="ph-btn"
                            disabled={!!sellLocked(now)}
                            title={sellLocked(now) ? "The book is closed until the session runs" : undefined}
                            onClick={() => {
                              const result = cancelSellOrder(order.code);
                              setProblem(result.ok ? {} : result.errors);
                            }}
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : data.matches.length === 0 ? (
          <p className="ph-empty">No match results yet. They appear after a session matches one of your orders.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Result</th>
                  <th>Buyer</th>
                  <th className="at-num">Value</th>
                  <th>Confirmations</th>
                  <th>Status</th>
                  <th aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {data.matches.map((match) => {
                  const mine = match.supplier === "PENDING" && ["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"].includes(match.status) && now <= match.deadline;
                  return (
                    <tr key={match.code}>
                      <td className="at-product">
                        <strong>
                          {match.code} · {kg(match.quantity)}
                        </strong>
                        <span>
                          {match.crop} {match.variety} · {perKg(match.clearingPrice)} · {match.sessionCode} · {match.deliveryLocation}, {match.deliveryWindow}
                        </span>
                      </td>
                      <td className="at-plain">{match.buyer}</td>
                      <td className="at-num">{vnd(match.total)}</td>
                      <td className="at-plain">
                        Buyer: {match.buyerSide.toLowerCase()} · You: {match.supplier.toLowerCase()}
                        {mine && (
                          <small>
                            {" "}
                            · <TimeLeft until={match.deadline} prefix="" /> left
                          </small>
                        )}
                      </td>
                      <td>
                        <Pill tone={MATCH_TONE[match.status]}>{MATCH_LABEL[match.status]}</Pill>
                        {match.reason && <small> {match.reason}</small>}
                      </td>
                      <td className="at-action">
                        {mine && (
                          <span className="lc-inline-actions">
                            <button
                              type="button"
                              className="ph-btn ph-btn--primary"
                              onClick={() => {
                                const result = confirmMatch(match.code);
                                setProblem(result.ok ? {} : result.errors);
                              }}
                            >
                              Confirm
                            </button>
                            <button type="button" className="ph-btn" onClick={() => setRejecting(match.code)}>
                              Reject
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ReasonDialog
        open={!!rejecting}
        title={`Reject ${rejecting}`}
        text="The kilograms go back to your sell order (or the lot). The buyer sees the reason."
        confirmLabel="Reject result"
        danger
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => {
          const result = rejectMatch(rejecting!, reason);
          return result.ok ? null : result.errors;
        }}
      />
    </main>
  );
}

function SellForm({ lotCode, onDone }: { lotCode: string; onDone: () => void }) {
  const data = useSupplierData();
  const lots = data.lots.filter(lotTradable);
  const [draft, setDraft] = useState<SellDraft>({ lotCode: lotCode || lots[0]?.code || "", quantity: 0, minPrice: 0, availableFrom: todayIso(), availableUntil: addDays(todayIso(), 5), timeInForce: "DAY", deliveryTerms: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof SellDraft>(key: K, value: SellDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const lot = data.lots.find((item) => item.code === draft.lotCode);
  return (
    <form
      className="ph-card bf-section lc-form"
      onSubmit={(event) => {
        event.preventDefault();
        const result = placeSellOrder(draft);
        if (result.ok) onDone();
        else setErrors(result.errors);
      }}
    >
      <h2>New sell order</h2>
      <SellingGate />
      <div className="bf-grid">
        <Field label="Supply lot" error={errors.lotCode}>
          <select value={draft.lotCode} onChange={(e) => set("lotCode", e.target.value)}>
            <option value="">Choose…</option>
            {lots.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.crop} {item.variety} · {kg(lotAvailable(item))} free</option>)}
          </select>
        </Field>
        <Field label="Quantity (kg)" error={errors.quantity} hint={lot ? `${kg(lotAvailable(lot))} free on the lot` : undefined}>
          <input type="number" min={0} value={draft.quantity || ""} onChange={(e) => set("quantity", Number(e.target.value))} />
        </Field>
        <Field label="Lowest price you accept (₫/kg)" error={errors.minPrice}>
          <input type="number" min={0} value={draft.minPrice || ""} onChange={(e) => set("minPrice", Number(e.target.value))} />
        </Field>
        <Field label="Supply from" error={errors.availableFrom}>
          <input type="date" value={draft.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} />
        </Field>
        <Field label="Supply until">
          <input type="date" value={draft.availableUntil} onChange={(e) => set("availableUntil", e.target.value)} />
        </Field>
        <Field label="Stays in the book">
          <select value={draft.timeInForce} onChange={(e) => set("timeInForce", e.target.value as SellDraft["timeInForce"])}>
            <option value="DAY">Next session only</option>
            <option value="GTC">Until a date</option>
          </select>
        </Field>
        {draft.timeInForce === "GTC" && (
          <Field label="Until" error={errors.validUntil}>
            <input type="date" value={draft.validUntil ?? ""} onChange={(e) => set("validUntil", e.target.value)} />
          </Field>
        )}
        <Field label="Delivery terms (optional)" wide>
          <input value={draft.deliveryTerms ?? ""} onChange={(e) => set("deliveryTerms", e.target.value)} />
        </Field>
      </div>
      <FormProblem errors={errors} />
      <div className="bf-actions">
        <button type="button" className="ph-btn" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="ph-btn ph-btn--primary">
          Place sell order
        </button>
      </div>
    </form>
  );
}
