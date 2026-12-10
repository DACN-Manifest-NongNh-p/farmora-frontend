// One supplier auction as a card: the product being sold, the auction's terms and how many buyers are
// taking part, and the seller, with the signed-in buyer's own bid at the foot. Other buyers' bids are
// sealed, so only their number is shown.
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { useParty } from "@/lib/parties";
import { producerProfile } from "../data/producers";
import { ownBid, participantCount } from "../model/auctions";
import { AUCTION_LABEL, BID_LABEL, GRADE_LABEL, zoneLabel } from "../model/catalog";
import { useBuyerData } from "../model/store";
import { formatClock, formatDateRange, formatDateTime, formatLeft } from "../model/time";
import type { Auction } from "../model/types";
import { kg, perKg, vnd } from "../ui/format";
import { ProductIcon } from "../ui/ProductIcon";
import { Pill } from "../ui/parts";
import { Seller } from "../ui/Seller";
import { AUCTION_TONE, BID_TONE } from "../ui/tones";
import { Deal, useMarketPrice } from "./Deal";
import "../styles/AuctionList.css";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ac-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Where the auction is in its life: a live clock, an opening time, or how it ended. */
function Timing({ auction }: { auction: Auction }) {
  const now = useNow(1000);
  const left = auction.endTime - now;
  if (auction.status === "ACTIVE") {
    const soon = left < 3_600_000;
    const share = Math.max(0, Math.min(1, left / (auction.endTime - auction.startTime)));
    return (
      <div className="ac-timing">
        <strong className={soon ? "ac-clock is-soon" : "ac-clock"}>{soon ? formatClock(left) : `${formatLeft(left)} left`}</strong>
        <span className={soon ? "ac-drain is-soon" : "ac-drain"} aria-hidden="true">
          <i style={{ width: `${share * 100}%` }} />
        </span>
        <small>Closes {formatDateTime(auction.endTime)}</small>
      </div>
    );
  }
  if (auction.status === "SCHEDULED") {
    return (
      <div className="ac-timing">
        <strong className="ac-clock is-later">Opens in {formatLeft(auction.startTime - now)}</strong>
        <small>{formatDateTime(auction.startTime)}</small>
      </div>
    );
  }
  return (
    <div className="ac-timing">
      <Pill tone={AUCTION_TONE[auction.status]}>{AUCTION_LABEL[auction.status]}</Pill>
      <small>Ended {formatDateTime(auction.endedAt ?? auction.endTime)}</small>
    </div>
  );
}

export function AuctionCard({ auction }: { auction: Auction }) {
  const data = useBuyerData();
  const market = useMarketPrice()(auction);
  const seller = useParty(auction.supplier);
  const track = producerProfile(auction.supplier);
  const lot = data.lots.find((item) => item.code === auction.lotCode);
  const bid = ownBid(auction, data.bids);
  const allocation = data.auctionAllocations.find((item) => item.auctionCode === auction.code && item.status === "PENDING_CONFIRMATION");
  const bidders = participantCount(auction, data.bids);
  const active = auction.status === "ACTIVE";
  const to = `/buyer/auctions/${auction.code}`;
  const cta = allocation ? "Confirm" : active ? (bid?.status === "SUBMITTED" ? "Change bid" : "Bid now") : "View";
  const verified = lot?.qualityEvidence === "DOCUMENT_VERIFIED";

  return (
    <li className={allocation ? "ac-card is-won" : "ac-card"}>
      <header className="ac-head">
        <ProductIcon crop={auction.crop} size={44} />
        <div className="ac-title">
          <h3>
            <Link to={to}>{auction.name}</Link>
          </h3>
          <p>
            {auction.crop} · {auction.variety} · {GRADE_LABEL[auction.grade]}
            <span className="ac-code">{auction.code}</span>
          </p>
        </div>
        <Timing auction={auction} />
      </header>

      {auction.description && <p className="ac-note">{auction.description}</p>}

      <div className="ac-body">
        <section aria-label="Product">
          <h4>Product</h4>
          <dl>
            <Fact label="Quality">
              {verified ? (
                <span className="ac-ok">
                  <BadgeCheck size={14} aria-hidden="true" /> Documents verified
                </span>
              ) : (
                "Self-declared"
              )}
            </Fact>
            <Fact label="Certifications">
              {lot?.certifications.length ? (
                <span className="ac-chips">
                  {lot.certifications.map((cert) => (
                    <span key={cert}>{cert}</span>
                  ))}
                </span>
              ) : (
                "None declared"
              )}
            </Fact>
            <Fact label="Origin">{lot ? `${lot.region}` : zoneLabel(auction.zone)}</Fact>
            {lot && <Fact label="Fresh window">{formatDateRange(lot.availableFrom, lot.availableUntil)}</Fact>}
            {lot && (
              <Fact label="Lot">
                {kg(lot.available)} left of {kg(lot.quantity)}
              </Fact>
            )}
            {lot?.puc && <Fact label="Growing area ID">{lot.puc}</Fact>}
          </dl>
        </section>

        <section aria-label="Auction">
          <h4>Auction</h4>
          <dl>
            <Fact label="Starting price">
              <strong>{perKg(auction.startingPrice)}</strong> <Deal start={auction.startingPrice} market={market} />
            </Fact>
            <Fact label="Quantity">
              {kg(auction.quantity)} <small>· min bid {kg(auction.minBidQuantity)}</small>
            </Fact>
            <Fact label="Value at start">{vnd(auction.quantity * auction.startingPrice)}</Fact>
            <Fact label="Taking part">
              <span className={bidders ? "ac-people" : "ac-people is-none"}>
                <Users size={14} aria-hidden="true" />
                {bidders === 0 ? (auction.status === "SCHEDULED" ? "Not open yet" : "No bids yet") : `${bidders} buyer${bidders === 1 ? "" : "s"} ${active ? "bidding" : "bid"}`}
              </span>
            </Fact>
            <Fact label="Runs">
              {formatDateTime(auction.startTime)} → {formatDateTime(auction.endTime)}
              <small> · {formatLeft(auction.endTime - auction.startTime)}</small>
            </Fact>
            <Fact label="Delivery">
              {auction.deliveryLocation}
              {auction.deliveryTerms && <small className="ac-block">{auction.deliveryTerms}</small>}
            </Fact>
          </dl>
        </section>

        <section aria-label="Seller">
          <h4>Seller</h4>
          <Seller name={auction.supplier} size={40} />
          <dl className="ac-stats">
            {track ? (
              <>
                <Fact label="Orders done">{track.completedOrders}</Fact>
                <Fact label="On time">{track.onTimeRate}%</Fact>
                <Fact label="Fulfilled">{track.fulfilmentRate}%</Fact>
                <Fact label="Grade as declared">{track.gradeAccuracy}%</Fact>
                <Fact label="Replies in">~{track.responseHours} h</Fact>
                <Fact label="Seller since">{track.memberSince}</Fact>
              </>
            ) : (
              <>
                <Fact label="Orders done">{seller?.completedOrders ?? 0}</Fact>
                <Fact label="Seller since">{seller?.memberSince ?? "—"}</Fact>
              </>
            )}
          </dl>
        </section>
      </div>

      <footer className="ac-foot">
        <div className="ac-mine">
          {allocation && bid ? (
            <span className="ac-won">
              <Trophy size={14} aria-hidden="true" /> You won · {perKg(bid.price)} × {kg(bid.quantity)}
            </span>
          ) : bid ? (
            <>
              <span>
                Your bid <strong>{perKg(bid.price)}</strong> × {kg(bid.quantity)}
              </span>
              <Pill tone={BID_TONE[bid.status]}>{BID_LABEL[bid.status]}</Pill>
            </>
          ) : (
            <span className="ac-none">You have not bid on this auction</span>
          )}
        </div>
        <Link to={to} className={cta === "View" ? "ph-btn" : "ph-btn ph-btn--primary"}>
          {cta} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </footer>
    </li>
  );
}
