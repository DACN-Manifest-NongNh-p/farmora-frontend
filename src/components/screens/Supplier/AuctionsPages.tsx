// B3.2 supplier-led auction: auction part of a published lot with sealed bids; when it ends, choose
// who gets how much. Each chosen buyer confirms within the window; a decline or expiry lets you pick a
// replacement bid. Confirmed allocations become transactions.
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { Facts, Field, History, PageHead, Pill, ReasonDialog, TimeLeft } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { formatDateTime, fromLocalInput, toLocalInput } from "../Buyer/model/time";
import {
  allocate,
  cancelAuction,
  deleteDraftAuction,
  endEarly,
  finishAuction,
  lotAvailable,
  lotTradable,
  publishAuction,
  saveAuction,
  useSupplierData,
  type AuctionDraft,
} from "./model/store";
import { FormProblem, SellingGate } from "./ui";
import { MY_AUCTION_LABEL, MY_AUCTION_TONE } from "./labels";

export function AuctionsPage() {
  const data = useSupplierData();
  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Supplier-led auction"
        title="Your auctions"
        summary={`${data.auctions.filter((item) => item.status === "ACTIVE").length} taking bids · ${data.auctions.filter((item) => item.status === "ENDED").length} to allocate`}
        help="Put part of a published lot up for auction with a starting price and minimum bid. Buyers bid without seeing each other's bids. When it ends, choose which bids win and how much each gets; buyers confirm and transactions are created."
        actions={
          <Link to="/supplier/auctions/new" className="ph-btn ph-btn--primary">
            <Plus size={15} /> New auction
          </Link>
        }
      />
      <section className="ph-card bo-panel">
        {data.auctions.length === 0 ? (
          <p className="ph-empty">No auctions yet.</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Auction</th>
                  <th className="at-num">Quantity</th>
                  <th className="at-num">Starting</th>
                  <th>Timing</th>
                  <th className="at-num">Bids</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.auctions.map((auction) => (
                  <tr key={auction.code}>
                    <td>
                      <Link to={`/supplier/auctions/${auction.code}`} className="at-product">
                        <strong>{auction.name}</strong>
                        <span>
                          {auction.code} · {auction.crop} {auction.variety} · Grade {auction.grade} · {auction.lotCode}
                        </span>
                      </Link>
                    </td>
                    <td className="at-num">{kg(auction.quantity)}</td>
                    <td className="at-num">{perKg(auction.startingPrice)}</td>
                    <td className="at-plain">{auction.status === "ACTIVE" ? <TimeLeft until={auction.endTime} prefix="Ends in " /> : auction.status === "SCHEDULED" ? `Opens ${formatDateTime(auction.startTime)}` : formatDateTime(auction.endedAt ?? auction.endTime)}</td>
                    <td className="at-num">{data.bids.filter((bid) => bid.auctionCode === auction.code).length}</td>
                    <td>
                      <Pill tone={MY_AUCTION_TONE[auction.status]}>{MY_AUCTION_LABEL[auction.status]}</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export function AuctionFormPage() {
  const data = useSupplierData();
  const navigate = useNavigate();
  const { code } = useParams();
  const [params] = useSearchParams();
  const existing = code ? data.auctions.find((item) => item.code === code && item.status === "DRAFT") : undefined;
  const lots = data.lots.filter(lotTradable);
  const [draft, setDraft] = useState<AuctionDraft>(() => {
    const start = Date.now() + 5 * 60_000;
    return existing
      ? { lotCode: existing.lotCode, name: existing.name, description: existing.description, quantity: existing.quantity, minBid: existing.minBid, startingPrice: existing.startingPrice, startTime: existing.startTime, endTime: existing.endTime, deliveryLocation: existing.deliveryLocation, deliveryTerms: existing.deliveryTerms, conditions: existing.conditions }
      : { lotCode: params.get("lot") ?? lots[0]?.code ?? "", name: "", quantity: 0, minBid: 100, startingPrice: 0, startTime: start, endTime: start + 2 * 3_600_000, deliveryLocation: lots.find((lot) => lot.code === params.get("lot"))?.deliveryLocation ?? lots[0]?.deliveryLocation ?? "" };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AuctionDraft>(key: K, value: AuctionDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const lot = data.lots.find((item) => item.code === draft.lotCode);
  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/auctions" className="ph-back">
        <ArrowLeft size={16} /> Auctions
      </Link>
      <PageHead eyebrow={existing ? `Draft ${existing.code}` : "New auction"} title={draft.name || "Auction details"} summary="Saved as a draft; the quantity is held on the lot when you publish." />
      <form
        className="ph-card bf-section lc-form"
        onSubmit={(event) => {
          event.preventDefault();
          const result = saveAuction(draft, existing?.code);
          if (result.ok) navigate(`/supplier/auctions/${result.value}`);
          else setErrors(result.errors);
        }}
      >
        <SellingGate />
        <div className="bf-grid">
          <Field label="Supply lot" error={errors.lotCode}>
            <select value={draft.lotCode} onChange={(e) => set("lotCode", e.target.value)}>
              <option value="">Choose…</option>
              {lots.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.crop} {item.variety} · {kg(lotAvailable(item))} free</option>)}
            </select>
          </Field>
          <Field label="Auction name" error={errors.name}>
            <input value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Quantity (kg)" error={errors.quantity} hint={lot ? `${kg(lotAvailable(lot))} free` : undefined}>
            <input type="number" min={0} value={draft.quantity || ""} onChange={(e) => set("quantity", Number(e.target.value))} />
          </Field>
          <Field label="Minimum bid (kg)" error={errors.minBid}>
            <input type="number" min={1} value={draft.minBid || ""} onChange={(e) => set("minBid", Number(e.target.value))} />
          </Field>
          <Field label="Starting price (₫/kg)" error={errors.startingPrice}>
            <input type="number" min={0} value={draft.startingPrice || ""} onChange={(e) => set("startingPrice", Number(e.target.value))} />
          </Field>
          <Field label="Opens">
            <input type="datetime-local" value={toLocalInput(draft.startTime)} onChange={(e) => set("startTime", fromLocalInput(e.target.value))} />
          </Field>
          <Field label="Closes" error={errors.endTime}>
            <input type="datetime-local" value={toLocalInput(draft.endTime)} onChange={(e) => set("endTime", fromLocalInput(e.target.value))} />
          </Field>
          <Field label="Handover location" error={errors.deliveryLocation}>
            <input value={draft.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
          </Field>
          <Field label="Delivery terms" wide>
            <input value={draft.deliveryTerms ?? ""} onChange={(e) => set("deliveryTerms", e.target.value)} />
          </Field>
          <Field label="Description" wide>
            <textarea rows={2} value={draft.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Conditions for bidders" wide>
            <input value={draft.conditions ?? ""} onChange={(e) => set("conditions", e.target.value)} />
          </Field>
        </div>
        <FormProblem errors={errors} />
        <div className="bf-actions">
          <button type="submit" className="ph-btn ph-btn--primary">
            Save draft
          </button>
        </div>
      </form>
    </main>
  );
}

export function AuctionDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const navigate = useNavigate();
  const auction = data.auctions.find((item) => item.code === code);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [split, setSplit] = useState<Record<string, number>>({});
  const [asking, setAsking] = useState<"cancel" | "end" | null>(null);
  if (!auction) {
    return (
      <main className="ph-main">
        <Link to="/supplier/auctions" className="ph-back">
          <ArrowLeft size={16} /> Auctions
        </Link>
        <p className="ph-empty">Auction {code} was not found.</p>
      </main>
    );
  }
  const bids = data.bids.filter((bid) => bid.auctionCode === auction.code).sort((a, b) => b.price - a.price || a.submittedAt - b.submittedAt);
  const allocations = data.allocations.filter((item) => item.auctionCode === auction.code);
  const live = allocations.filter((item) => ["PENDING_CONFIRMATION", "CONFIRMED"].includes(item.status)).reduce((sum, item) => sum + item.quantity, 0);
  const choosing = auction.status === "ENDED" || (auction.status === "PENDING_CONFIRMATION" && !allocations.some((item) => item.status === "PENDING_CONFIRMATION") && live < auction.quantity);
  const chosen = Object.values(split).reduce((sum, value) => sum + (value || 0), 0);
  const result = (r: { ok: boolean; errors?: Record<string, string> }) => setErrors(r.ok ? {} : r.errors ?? {});

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/auctions" className="ph-back">
        <ArrowLeft size={16} /> Auctions
      </Link>
      <PageHead eyebrow={`Auction ${auction.code}`} title={auction.name} summary={`${kg(auction.quantity)} ${auction.crop.toLowerCase()} · from ${perKg(auction.startingPrice)} · lot ${auction.lotCode}`} actions={<Pill tone={MY_AUCTION_TONE[auction.status]}>{MY_AUCTION_LABEL[auction.status]}</Pill>} />
      <div className="bf-columns">
        <div className="bf-col-main">
          {auction.status === "DRAFT" && (
            <section className="ph-card bf-section">
              <h2>Publish</h2>
              <SellingGate />
              <div className="bf-actions">
                <button
                  type="button"
                  className="ph-btn"
                  onClick={() => {
                    deleteDraftAuction(auction.code);
                    navigate("/supplier/auctions");
                  }}
                >
                  Delete draft
                </button>
                <Link to={`/supplier/auctions/${auction.code}/edit`} className="ph-btn">
                  Edit
                </Link>
                <button type="button" className="ph-btn ph-btn--primary" onClick={() => result(publishAuction(auction.code))}>
                  Publish auction
                </button>
              </div>
            </section>
          )}
          {(auction.status === "SCHEDULED" || auction.status === "ACTIVE") && (
            <section className="ph-card bf-section">
              <h2>{auction.status === "ACTIVE" ? <>Taking bids · <TimeLeft until={auction.endTime} prefix="ends in " /></> : `Opens ${formatDateTime(auction.startTime)}`}</h2>
              <div className="bf-actions">
                <button type="button" className="ph-btn ph-btn--warn" onClick={() => setAsking("cancel")}>
                  Cancel auction
                </button>
                {auction.status === "ACTIVE" && (
                  <button type="button" className="ph-btn" onClick={() => setAsking("end")}>
                    End early
                  </button>
                )}
              </div>
            </section>
          )}
          <FormProblem errors={errors} />
          <section className="ph-card bf-section">
            <h2>Bids ({bids.length})</h2>
            {bids.length === 0 ? (
              <p className="ph-empty">No bids yet.</p>
            ) : (
              <table className="at-table">
                <thead>
                  <tr>
                    <th>Buyer</th>
                    <th className="at-num">Price</th>
                    <th className="at-num">Quantity</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    {choosing && <th>Give (kg)</th>}
                  </tr>
                </thead>
                <tbody>
                  {bids.map((bid) => (
                    <tr key={bid.code}>
                      <td className="at-plain">
                        {bid.buyer}
                        {bid.note && <small> · {bid.note}</small>}
                      </td>
                      <td className="at-num">{perKg(bid.price)}</td>
                      <td className="at-num">{kg(bid.quantity)}</td>
                      <td className="at-plain">{formatDateTime(bid.submittedAt)}</td>
                      <td>
                        <Pill tone={bid.status === "CONFIRMED" ? "good" : bid.status === "ACCEPTED" ? "info" : bid.status === "SUBMITTED" ? "neutral" : "muted"}>{bid.status.toLowerCase()}</Pill>
                      </td>
                      {choosing && (
                        <td>
                          {["SUBMITTED", "REJECTED"].includes(bid.status) && (
                            <>
                              <input type="number" min={0} max={bid.quantity} className="sp-split" value={split[bid.code] ?? ""} onChange={(e) => setSplit({ ...split, [bid.code]: Number(e.target.value) })} aria-label={`Kilograms for ${bid.buyer}`} />
                              {errors[bid.code] && <small className="bf-error">{errors[bid.code]}</small>}
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {choosing && bids.length > 0 && (
              <div className="bf-actions">
                <span className="ph-muted">
                  {kg(chosen)} chosen · {kg(Math.max(0, auction.quantity - live))} left to allocate
                </span>
                {auction.status === "PENDING_CONFIRMATION" && (
                  <button type="button" className="ph-btn" onClick={() => result(finishAuction(auction.code))}>
                    Finish with what is confirmed
                  </button>
                )}
                <button
                  type="button"
                  className="ph-btn ph-btn--primary"
                  onClick={() => {
                    const r = allocate(auction.code, split);
                    result(r);
                    if (r.ok) setSplit({});
                  }}
                >
                  {auction.status === "ENDED" ? "Send results to buyers" : "Offer to replacement bids"}
                </button>
              </div>
            )}
          </section>
          {allocations.length > 0 && (
            <section className="ph-card bf-section">
              <h2>Results</h2>
              <table className="at-table">
                <tbody>
                  {allocations.map((item) => (
                    <tr key={item.id}>
                      <td className="at-plain">
                        {item.id} · {item.buyer}
                      </td>
                      <td className="at-num">
                        {kg(item.quantity)} · {vnd(item.quantity * item.price)}
                      </td>
                      <td>
                        <Pill tone={item.status === "CONFIRMED" ? "good" : item.status === "PENDING_CONFIRMATION" ? "info" : "muted"}>{item.status === "PENDING_CONFIRMATION" ? "Waiting for the buyer" : item.status.toLowerCase()}</Pill>
                        {item.status === "PENDING_CONFIRMATION" && <TimeLeft until={item.deadline} prefix=" · " />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>Terms</h2>
            <Facts
              items={[
                ["Lot", <Link key="l" to={`/supplier/lots/${auction.lotCode}`}>{auction.lotCode}</Link>],
                ["Quantity", kg(auction.quantity)],
                ["Minimum bid", kg(auction.minBid)],
                ["Starting price", perKg(auction.startingPrice)],
                ["Opens", formatDateTime(auction.startTime)],
                ["Closes", formatDateTime(auction.endTime)],
                ["Handover", auction.deliveryLocation],
                ["Delivery terms", auction.deliveryTerms],
                ["Conditions", auction.conditions],
                ["Ended", auction.endReason],
                ["Cancelled", auction.cancelReason],
              ]}
            />
          </section>
          <History entries={auction.history} self="SUPPLIER" />
        </aside>
      </div>
      <ReasonDialog
        open={asking === "cancel"}
        title={`Cancel ${auction.code}`}
        text="Bids are rejected and the held quantity goes back to the lot. Bidders see the reason."
        confirmLabel="Cancel auction"
        danger
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const r = cancelAuction(auction.code, reason);
          return r.ok ? null : r.errors;
        }}
      />
      <ReasonDialog
        open={asking === "end"}
        title={`End ${auction.code} now`}
        text="No more bids are taken; you then choose the winners."
        confirmLabel="End auction"
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const r = endEarly(auction.code, reason);
          return r.ok ? null : r.errors;
        }}
      />
    </main>
  );
}
