// B3.2 Supplier-led auctions from the buyer's side: find open and scheduled auctions (FR-B3.2-10),
// follow your bids, and confirm results the supplier allocated to you.
import { Users } from "lucide-react";
import { AuctionDemo } from "../LandingPage/sections/Demos";
import { useNow } from "@/components/orders/useNow";
import { Link, useSearchParams } from "react-router-dom";
import { bidFor, participantCount } from "./model/auctions";
import { zoneLabel } from "./model/catalog";
import { pendingActions, useBuyerData } from "./model/store";
import { formatClock } from "./model/time";
import type { Auction } from "./model/types";
import { PageHead, Tabs } from "./ui/parts";
import { AuctionCard } from "./sections/AuctionCard";
import { BidCard, BidSummary } from "./sections/BidCard";
import { Deal, useMarketPrice } from "./sections/Deal";
import { kg, perKg } from "./ui/format";

type Tab = "open" | "mine";
type Sort = "ending" | "price" | "bidders";

/** The auctions closing first, as a light strip of compact tiles with a live clock. */
function EndingSoon({ auctions }: { auctions: Auction[] }) {
  const now = useNow(1000);
  const market = useMarketPrice();
  const { bids } = useBuyerData();
  if (auctions.length === 0) return null;
  return (
    <section className="at-soon" aria-labelledby="ending-title">
      <h2 id="ending-title">
        <span className="at-live" aria-hidden="true" /> Ending soon
      </h2>
      <ol className="at-soon-list">
        {auctions.map((auction) => {
          const left = auction.endTime - now;
          const share = Math.max(0, Math.min(1, left / (auction.endTime - auction.startTime)));
          const hot = left < 3_600_000;
          return (
            <li key={auction.code}>
              <Link to={`/buyer/auctions/${auction.code}`} className={hot ? "at-soon-item is-hot" : "at-soon-item"}>
                <span className="at-soon-main">
                  <strong>
                    {auction.crop} <small>{kg(auction.quantity)}</small>
                  </strong>
                  <span>
                    {perKg(auction.startingPrice)} <Deal start={auction.startingPrice} market={market(auction)} />
                  </span>
                  <small className="at-soon-people">
                    <Users size={12} aria-hidden="true" /> {participantCount(auction, bids)} bidding
                  </small>
                </span>
                <span className="at-soon-clock">{formatClock(left)}</span>
                <span className="at-soon-bar" aria-hidden="true">
                  <i style={{ width: `${share * 100}%` }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function AuctionsPage() {
  const data = useBuyerData();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") === "mine" ? "mine" : "open") as Tab;
  const crop = params.get("crop") ?? "";
  const zone = params.get("zone") ?? "";
  const sort = (params.get("sort") === "price" ? "price" : params.get("sort") === "bidders" ? "bidders" : "ending") as Sort;
  const pending = pendingActions(data);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const bidOn = new Set(data.bids.filter((bid) => bid.status !== "WITHDRAWN" || data.auctions.find((item) => item.code === bid.auctionCode)?.status === "ACTIVE").map((bid) => bid.auctionCode));
  const open = data.auctions
    .filter((auction) => (auction.status === "ACTIVE" || auction.status === "SCHEDULED") && (!crop || auction.crop === crop) && (!zone || auction.zone === zone))
    .sort((a, b) =>
      sort === "price"
        ? a.startingPrice - b.startingPrice
        : sort === "bidders"
          ? participantCount(b, data.bids) - participantCount(a, data.bids)
          : (a.status === "ACTIVE" ? a.endTime : a.startTime + 1e13) - (b.status === "ACTIVE" ? b.endTime : b.startTime + 1e13),
    );
  // Each auction the buyer bid on, with its bid. Waiting-for-you results first, then live bids, then the rest, newest first.
  const mine = data.auctions
    .filter((auction) => bidOn.has(auction.code))
    .flatMap((auction) => {
      const bid = bidFor(auction, data.bids);
      return bid ? [{ auction, bid }] : [];
    })
    .sort((a, b) => {
      const rank = ({ auction, bid }: { auction: Auction; bid: (typeof data.bids)[number] }) =>
        data.auctionAllocations.some((item) => item.bidCode === bid.code && item.status === "PENDING_CONFIRMATION") ? 0 : auction.status === "ACTIVE" ? 1 : 2;
      return rank(a) - rank(b) || (b.auction.endedAt ?? b.auction.endTime) - (a.auction.endedAt ?? a.auction.endTime);
    });
  const zones = [...new Set(data.auctions.map((auction) => auction.zone))];

  return (
    <main className="ph-main bf-page bf-auction-market">
      <PageHead
        eyebrow="Auctions"
        title="Supplier auctions"
        summary="Bid on lots that suppliers put up for auction."
        demo={<AuctionDemo />}
        help="Each auction has a starting price and a minimum quantity. Bid a price and a quantity before it ends; you can change or withdraw your bid until then. Other buyers never see your bid. When it ends, the supplier chooses bids and how much each gets, and you confirm within 24 hours."
      />

      {tab === "open" && !crop && !zone && (
        <EndingSoon auctions={data.auctions.filter((auction) => auction.status === "ACTIVE").sort((a, b) => a.endTime - b.endTime).slice(0, 3)} />
      )}

      <section className="ph-card bo-panel">
        <Tabs
          panel
          label="Show"
          value={tab}
          onChange={(id) => update("tab", id === "open" ? "" : id)}
          tabs={[
            { id: "open", label: "Open & upcoming", count: open.length },
            { id: "mine", label: "My bids", count: pending.auctionResults.length || mine.length, alert: pending.auctionResults.length > 0 },
          ]}
        />

        {tab === "open" && (
          <div className="bf-toolbar">
            <div className="bf-chips" role="group" aria-label="Product">
              <button type="button" className={!crop ? "ph-chip ph-chip--active" : "ph-chip"} onClick={() => update("crop", "")}>
                All products
              </button>
              {[...new Set(data.auctions.map((auction) => auction.crop))].map((name) => (
                <button key={name} type="button" className={crop === name ? "ph-chip ph-chip--active" : "ph-chip"} onClick={() => update("crop", name)}>
                  {name}
                </button>
              ))}
            </div>
            <div className="bf-toolbar-right">
              <select value={zone} onChange={(event) => update("zone", event.target.value)} aria-label="Ships from">
                <option value="">Any region</option>
                {zones.map((code) => (
                  <option key={code} value={code}>
                    {zoneLabel(code)}
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(event) => update("sort", event.target.value === "ending" ? "" : event.target.value)} aria-label="Sort">
                <option value="ending">Ending soonest</option>
                <option value="price">Lowest starting price</option>
                <option value="bidders">Most bidders</option>
              </select>
            </div>
          </div>
        )}
        {tab === "open" ? (
          open.length === 0 ? (
            <p className="ph-empty">No auction is open or scheduled for this filter.</p>
          ) : (
            <ul className="ac-list">
              {open.map((auction) => (
                <AuctionCard key={auction.code} auction={auction} />
              ))}
            </ul>
          )
        ) : mine.length === 0 ? (
          <p className="ph-empty">You have not bid on any auction yet.</p>
        ) : (
          <>
            <BidSummary items={mine} />
            <ul className="ac-list">
              {mine.map(({ auction, bid }) => (
                <BidCard key={bid.code} auction={auction} bid={bid} />
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
