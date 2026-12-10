// "My bids": one card per bid with what you offered, how it compares, how the auction is going, the
// result once the supplier has chosen, and the bid's history. Other buyers' bids are sealed, so only
// their number appears.
import type { ReactNode } from "react";
import { ArrowRight, CalendarClock, Gavel, Hourglass, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { participantCount } from "../model/auctions";
import { AUCTION_ALLOCATION_LABEL, AUCTION_LABEL, BID_LABEL, GRADE_LABEL } from "../model/catalog";
import { useBuyerData } from "../model/store";
import { formatDateTime, formatLeft } from "../model/time";
import type { Actor, Auction, Bid } from "../model/types";
import { kg, perKg, vnd } from "../ui/format";
import { ProductIcon } from "../ui/ProductIcon";
import { Pill } from "../ui/parts";
import { Seller } from "../ui/Seller";
import { AUCTION_ALLOCATION_TONE, AUCTION_TONE, BID_TONE } from "../ui/tones";
import { useMarketPrice } from "./Deal";
import "../styles/AuctionList.css";
import "../styles/BidCard.css";

const ACTOR: Record<Actor, string> = { BUYER: "You", SUPPLIER: "Seller", SYSTEM: "Farmora", COORDINATOR: "Coordinator" };

const percent = (value: number, base: number) => ((value - base) / base) * 100;
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="bc-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Totals across the bids, so the page opens with where you stand. */
export function BidSummary({ items }: { items: { auction: Auction; bid: Bid }[] }) {
  const data = useBuyerData();
  const now = useNow(1000);
  const live = items.filter(({ auction, bid }) => auction.status === "ACTIVE" && bid.status === "SUBMITTED");
  const waiting = data.auctionAllocations.filter((allocation) => allocation.status === "PENDING_CONFIRMATION");
  const won = data.auctionAllocations.filter((allocation) => allocation.status === "CONFIRMED");
  const lost = items.filter(({ bid }) => bid.status === "REJECTED" || bid.status === "DECLINED" || bid.status === "EXPIRED");
  const nextDeadline = waiting.length ? Math.min(...waiting.map((allocation) => allocation.deadline)) : undefined;
  const value = (list: { quantity: number; price: number }[]) => list.reduce((sum, item) => sum + item.quantity * item.price, 0);

  return (
    <ul className="bc-summary" aria-label="Bid totals">
      <li>
        <small>Live bids</small>
        <strong>{live.length}</strong>
        <span>{live.length ? `${vnd(value(live.map(({ bid }) => bid)))} offered` : "None open"}</span>
      </li>
      <li className={waiting.length ? "is-alert" : undefined}>
        <small>Waiting for you</small>
        <strong>{waiting.length}</strong>
        <span>{nextDeadline ? `Confirm in ${formatLeft(nextDeadline - now)}` : "Nothing to confirm"}</span>
      </li>
      <li>
        <small>Won and confirmed</small>
        <strong>{won.length}</strong>
        <span>{won.length ? `${vnd(value(won.map((allocation) => ({ quantity: allocation.quantity, price: allocation.acceptedPrice }))))} secured` : "—"}</span>
      </li>
      <li>
        <small>Not selected</small>
        <strong>{lost.length}</strong>
        <span>{lost.length ? "Better luck next one" : "—"}</span>
      </li>
    </ul>
  );
}

/** What happened with the bid, in words and numbers. */
function Result({ auction, bid }: { auction: Auction; bid: Bid }) {
  const data = useBuyerData();
  const now = useNow(1000);
  const allocation = data.auctionAllocations.find((item) => item.bidCode === bid.code);

  if (allocation) {
    const partial = allocation.quantity < bid.quantity;
    return (
      <>
        <p className="bc-big">
          {kg(allocation.quantity)} at {perKg(allocation.acceptedPrice)}
        </p>
        <p className="bc-sub">
          {vnd(allocation.quantity * allocation.acceptedPrice)}
          {partial && ` · ${kg(allocation.quantity)} of the ${kg(bid.quantity)} you bid`}
        </p>
        <Pill tone={AUCTION_ALLOCATION_TONE[allocation.status]}>{AUCTION_ALLOCATION_LABEL[allocation.status]}</Pill>
        {allocation.status === "PENDING_CONFIRMATION" && (
          <p className="bc-note is-alert">
            <Hourglass size={13} aria-hidden="true" /> Confirm within {formatLeft(allocation.deadline - now)} or the quantity goes back to the seller.
          </p>
        )}
        {allocation.respondedAt && <p className="bc-note">Answered {formatDateTime(allocation.respondedAt)}</p>}
        {allocation.declineReason && <p className="bc-note">Reason: {allocation.declineReason}</p>}
      </>
    );
  }
  if (bid.status === "WITHDRAWN") return <p className="bc-sub">You withdrew this bid{auction.status === "ACTIVE" ? ". You can bid again until the auction ends." : "."}</p>;
  if (bid.status === "REJECTED") return <p className="bc-sub">The seller chose other bids. Nothing is owed.</p>;
  if (auction.status === "ACTIVE") {
    return (
      <>
        <p className="bc-big">In the running</p>
        <p className="bc-sub">The seller chooses after the auction closes in {formatLeft(auction.endTime - now)}. Until then you can change or withdraw your bid.</p>
      </>
    );
  }
  if (auction.status === "SCHEDULED") return <p className="bc-sub">Bidding opens {formatDateTime(auction.startTime)}.</p>;
  return <p className="bc-sub">The auction has closed; the seller is choosing bids.</p>;
}

export function BidCard({ auction, bid }: { auction: Auction; bid: Bid }) {
  const data = useBuyerData();
  const market = useMarketPrice()(auction);
  const allocation = data.auctionAllocations.find((item) => item.bidCode === bid.code);
  const bidders = participantCount(auction, data.bids);
  const toStart = percent(bid.price, auction.startingPrice);
  const toMarket = market ? percent(bid.price, market) : undefined;
  const active = auction.status === "ACTIVE";
  const pending = allocation?.status === "PENDING_CONFIRMATION";
  const to = `/buyer/auctions/${auction.code}`;
  const cta = pending ? "Confirm" : active ? (bid.status === "SUBMITTED" ? "Change bid" : "Bid again") : "View";

  return (
    <li className={pending ? "ac-card bc-card is-won" : "ac-card bc-card"}>
      <header className="ac-head">
        <ProductIcon crop={auction.crop} size={44} />
        <div className="ac-title">
          <h3>
            <Link to={to}>{auction.name}</Link>
          </h3>
          <p>
            {auction.crop} · {auction.variety} · {GRADE_LABEL[auction.grade]}
            <span className="ac-code">{auction.code}</span>
            <span className="ac-code">{bid.code}</span>
          </p>
        </div>
        <div className="bc-status">
          <Pill tone={BID_TONE[bid.status]}>{BID_LABEL[bid.status]}</Pill>
          <Pill tone={AUCTION_TONE[auction.status]}>
            <Gavel size={11} aria-hidden="true" /> {AUCTION_LABEL[auction.status]}
          </Pill>
        </div>
      </header>

      <div className="ac-body">
        <section aria-label="Your bid">
          <h4>Your bid</h4>
          <p className="bc-big">
            {perKg(bid.price)} <small>× {kg(bid.quantity)}</small>
          </p>
          <p className="bc-sub">{vnd(bid.price * bid.quantity)} if all of it is chosen</p>
          <dl>
            <Row label="Against start">
              {signed(toStart)} <small>(start {perKg(auction.startingPrice)})</small>
            </Row>
            {toMarket !== undefined && <Row label="Against market">{signed(toMarket)}</Row>}
            <Row label="Share of lot">
              {Math.round((bid.quantity / auction.quantity) * 100)}% <small>of {kg(auction.quantity)}</small>
            </Row>
            <Row label="Sent">{formatDateTime(bid.submittedAt)}</Row>
            {bid.deliveryPreference && <Row label="Delivery wish">{bid.deliveryPreference}</Row>}
            {bid.conditions && <Row label="Your terms">{bid.conditions}</Row>}
          </dl>
        </section>

        <section aria-label="Auction">
          <h4>Auction</h4>
          <dl>
            <Row label="Taking part">
              <span className="ac-people">
                <Users size={14} aria-hidden="true" /> You and {Math.max(0, bidders - 1)} other buyer{bidders === 2 ? "" : "s"}
              </span>
            </Row>
            <Row label="Runs">
              <span className="bc-when">
                <CalendarClock size={13} aria-hidden="true" />
                {formatDateTime(auction.startTime)} → {formatDateTime(auction.endTime)}
              </span>
            </Row>
            {auction.endReason && <Row label="Ended">{auction.endReason}</Row>}
            <Row label="Delivery">
              {auction.deliveryLocation}
              {auction.deliveryTerms && <small className="ac-block">{auction.deliveryTerms}</small>}
            </Row>
          </dl>
          <div className="bc-seller">
            <Seller name={auction.supplier} />
          </div>
        </section>

        <section aria-label="Result">
          <h4>{allocation ? "Result" : "Where it stands"}</h4>
          <Result auction={auction} bid={bid} />
        </section>
      </div>

      <details className="bc-history">
        <summary>Bid history ({bid.history.length})</summary>
        <ol>
          {[...bid.history].reverse().map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <time>{formatDateTime(entry.at)}</time>
              <span>
                <strong>{ACTOR[entry.by]}</strong> · {entry.action}
                {entry.note && <small>{entry.note}</small>}
              </span>
            </li>
          ))}
        </ol>
      </details>

      <footer className="ac-foot">
        <span className={allocation?.status === "CONFIRMED" ? "ac-won" : "ac-none"}>
          {allocation?.status === "CONFIRMED" ? (
            <>
              <Trophy size={14} aria-hidden="true" /> Won: {vnd(allocation.quantity * allocation.acceptedPrice)}
            </>
          ) : (
            `Bid ${bid.code}`
          )}
        </span>
        <Link to={to} className={cta === "View" ? "ph-btn" : "ph-btn ph-btn--primary"}>
          {cta} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </footer>
    </li>
  );
}
