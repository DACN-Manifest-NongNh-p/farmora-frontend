// The details of one auction's page, in tabs so the page stays short: the lot being sold, the prices
// side by side, how the auction unfolded, the seller and the bid's history. They only read data;
// bidding and confirming stay on AuctionDetailPage.
import { useState, type ReactNode } from "react";
import { BadgeCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { zoneLabel } from "../model/catalog";
import { useBuyerData } from "../model/store";
import { formatDateRange, formatDateTime } from "../model/time";
import type { Auction, AuctionAllocation, Bid, ClearingPrice, SupplyLot, Transaction } from "../model/types";
import { kg, perKg } from "../ui/format";
import { History, Tabs } from "../ui/parts";
import { ProducerCard } from "./ProducerTrust";
import "../styles/AuctionDetail.css";

const percent = (value: number, base: number) => ((value - base) / base) * 100;
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ad-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The lot behind the auction: how good it is, where it comes from and how long it stays fresh. */
function ProductPanel({ auction, lot }: { auction: Auction; lot?: SupplyLot }) {
  return (
    <div className="ad-panel">
      <dl className="ad-facts">
        <Fact label="Quality">
          {lot?.qualityEvidence === "DOCUMENT_VERIFIED" ? (
            <span className="ad-ok">
              <BadgeCheck size={14} aria-hidden="true" /> Documents checked by Farmora
            </span>
          ) : (
            "Declared by the seller, not checked"
          )}
        </Fact>
        <Fact label="Certifications">
          {lot?.certifications.length ? (
            <span className="ad-chips">
              {lot.certifications.map((cert) => (
                <span key={cert}>{cert}</span>
              ))}
            </span>
          ) : (
            "None declared"
          )}
        </Fact>
        <Fact label="Origin">{lot?.region ?? zoneLabel(auction.zone)}</Fact>
        <Fact label="Ships from">{zoneLabel(auction.zone)}</Fact>
        {lot?.puc && <Fact label="Growing area ID">{lot.puc}</Fact>}
        {lot && <Fact label="Fresh window">{formatDateRange(lot.availableFrom, lot.availableUntil)}</Fact>}
        {lot && (
          <Fact label="Whole lot">
            {kg(lot.quantity)} <small>· {kg(lot.available)} still available</small>
          </Fact>
        )}
        <Fact label="In this auction">
          {kg(auction.quantity)}
          {lot && lot.quantity > 0 && <small> · {Math.round((auction.quantity / lot.quantity) * 100)}% of the lot</small>}
        </Fact>
        {lot && (
          <Fact label="Lot code">
            <Link to={`/buyer/market/${lot.code}`}>{lot.code}</Link>
          </Fact>
        )}
      </dl>
      {auction.description && <p className="ad-note">{auction.description}</p>}
    </div>
  );
}

/** Market price over the last sessions, as a small line. */
function Trend({ history }: { history: ClearingPrice[] }) {
  if (history.length < 2) return null;
  const width = 120;
  const height = 34;
  const values = history.map((item) => item.price);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((value, index) => `${((index / (values.length - 1)) * width).toFixed(1)},${(height - 4 - ((value - min) / span) * (height - 8)).toFixed(1)}`).join(" ");
  const up = values[values.length - 1] >= values[0];
  return (
    <svg className={up ? "ad-trend is-up" : "ad-trend is-down"} viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Market price over the last ${history.length} sessions`}>
      <polyline points={points} />
    </svg>
  );
}

/** Starting price, market price, your bid and the accepted price on one scale. */
function PriceCheck({ auction, bid, allocation }: { auction: Auction; bid?: Bid; allocation?: AuctionAllocation }) {
  const { prices } = useBuyerData();
  const history = prices
    .filter((price) => price.crop === auction.crop && price.grade === auction.grade && (!price.variety || price.variety === auction.variety))
    .sort((a, b) => a.at - b.at)
    .slice(-8);
  const market = history.length ? history[history.length - 1].price : undefined;

  const rows = [
    market !== undefined && { label: "Market price", value: market, kind: "market", note: "last session" },
    { label: "Starting price", value: auction.startingPrice, kind: "start", note: "reserve set by the seller" },
    bid && { label: bid.status === "WITHDRAWN" ? "Your withdrawn bid" : "Your bid", value: bid.price, kind: "bid", note: `× ${kg(bid.quantity)}` },
    allocation && { label: "Accepted price", value: allocation.acceptedPrice, kind: "won", note: `× ${kg(allocation.quantity)}` },
  ].filter((row): row is { label: string; value: number; kind: string; note: string } => !!row);

  const low = Math.min(...rows.map((row) => row.value)) * 0.92;
  const high = Math.max(...rows.map((row) => row.value));

  return (
    <div className="ad-panel">
      <div className="ad-head">
        <span className="ad-sub">{history.length > 1 ? `Market price over the last ${history.length} sessions` : "Prices side by side"}</span>
        <Trend history={history} />
      </div>
      <ul className="ad-bars">
        {rows.map((row) => (
          <li key={row.label}>
            <span className="ad-bar-label">
              {row.label}
              <small>{row.note}</small>
            </span>
            <span className="ad-bar" aria-hidden="true">
              <i className={`is-${row.kind}`} style={{ width: `${18 + 82 * ((row.value - low) / (high - low || 1))}%` }} />
            </span>
            <span className="ad-bar-value">
              <strong>{perKg(row.value)}</strong>
              {row.kind !== "start" && <small>{signed(percent(row.value, auction.startingPrice))} vs start</small>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Step = { at: number; title: string; note?: string; tone?: "good" | "bad"; to?: string };

/** What happened, in order: opening, your bid, closing, the seller's choice, your answer, the contract. */
function AuctionTimeline({ auction, bid, allocation, transaction }: { auction: Auction; bid?: Bid; allocation?: AuctionAllocation; transaction?: Transaction }) {
  // Once a minute is plenty: it only decides which steps are still ahead.
  const now = useNow(60_000);
  const over = auction.status !== "ACTIVE" && auction.status !== "SCHEDULED";
  const steps: Step[] = [{ at: auction.startTime, title: auction.startTime > now ? "Opens for bids" : "Opened for bids", note: `${perKg(auction.startingPrice)} to start · ${kg(auction.quantity)}` }];

  const first = bid?.history[0];
  if (bid && first) steps.push({ at: first.at, title: "You placed a bid", note: first.note ?? `${perKg(bid.price)} × ${kg(bid.quantity)}` });

  steps.push({ at: over ? (auction.endedAt ?? auction.endTime) : auction.endTime, title: over ? "Auction closed" : "Closes", note: over ? auction.endReason : undefined });

  if (allocation) {
    steps.push({ at: allocation.createdAt, title: "Seller chose your bid", note: `${kg(allocation.quantity)} at ${perKg(allocation.acceptedPrice)}`, tone: "good" });
    if (allocation.respondedAt) {
      const label = { CONFIRMED: "You confirmed the result", DECLINED: "You declined the result", EXPIRED: "The result expired", RELEASED: "The quantity was released", PENDING_CONFIRMATION: "" }[allocation.status];
      steps.push({ at: allocation.respondedAt, title: label, note: allocation.declineReason, tone: allocation.status === "CONFIRMED" ? "good" : "bad" });
    } else if (allocation.status === "PENDING_CONFIRMATION") {
      steps.push({ at: allocation.deadline, title: "Confirm by", note: "after this the quantity goes back to the seller" });
    }
  } else {
    const verdict = bid?.history.find((entry) => entry.by === "SUPPLIER");
    if (verdict) steps.push({ at: verdict.at, title: verdict.action === "Not selected" ? "Seller chose other bids" : verdict.action, note: verdict.note, tone: "bad" });
  }
  if (transaction) steps.push({ at: transaction.createdAt, title: `Transaction ${transaction.code} created`, note: `${kg(transaction.quantity)} · ${transaction.deliveryTerms}`, tone: "good", to: `/buyer/transactions/${transaction.code}` });

  steps.sort((a, b) => a.at - b.at);

  return (
    <div className="ad-panel">
      <ol className="ad-timeline">
        {steps.map((step, index) => (
          <li key={`${step.at}-${index}`} className={[step.at > now ? "is-future" : "", step.tone ? `is-${step.tone}` : ""].join(" ").trim() || undefined}>
            <time>{formatDateTime(step.at)}</time>
            <span>
              <strong>{step.to ? <Link to={step.to}>{step.title}</Link> : step.title}</strong>
              {step.note && <small>{step.note}</small>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

type TabId = "lot" | "prices" | "timeline" | "seller" | "history";

/** All the detail panels behind one row of tabs. */
export function DetailsTabs({ auction, lot, bid, allocation, transaction }: { auction: Auction; lot?: SupplyLot; bid?: Bid; allocation?: AuctionAllocation; transaction?: Transaction }) {
  const [tab, setTab] = useState<TabId>("lot");
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "lot", label: "The lot" },
    { id: "prices", label: "Price check" },
    { id: "timeline", label: "How it went" },
    { id: "seller", label: "Seller" },
    ...(bid ? [{ id: "history" as const, label: "Bid history", count: bid.history.length }] : []),
  ];
  return (
    <section className="ph-card bo-panel ad-tabs" aria-label="Auction details">
      <Tabs panel label="Details" value={tab} onChange={setTab} tabs={tabs} />
      <div className="ad-tab" role="tabpanel">
        {tab === "lot" && <ProductPanel auction={auction} lot={lot} />}
        {tab === "prices" && <PriceCheck auction={auction} bid={bid} allocation={allocation} />}
        {tab === "timeline" && <AuctionTimeline auction={auction} bid={bid} allocation={allocation} transaction={transaction} />}
        {tab === "seller" && <ProducerCard name={auction.supplier} region={lot?.region ?? zoneLabel(auction.zone)} />}
        {tab === "history" && bid && <History entries={bid.history} title="Your bid history" />}
      </div>
    </section>
  );
}
