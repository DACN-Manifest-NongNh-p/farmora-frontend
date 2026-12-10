// Market board: a price board in the style of a stock exchange. Overview charts on top; below, one
// row per sell order (a seller's offer at an asking price), filtered by product. Nothing on a row
// navigates except its Buy button, which opens the buy-order form prefilled from the row. A buy
// order joins the next matching session; a bid at or above the ask can match, and trades happen at
// the session's clearing price (see model/engine.ts).
import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, BadgeCheck, Gavel } from "lucide-react";
import { Link } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { GRADE_LABEL, zoneLabel } from "../model/catalog";
import type { AskRow, CropStat } from "../model/prices";
import { upcomingSlot } from "../model/store";
import { formatTime } from "../model/time";
import { kg } from "../ui/format";
import { Seller } from "../ui/Seller";
import { MarketOverview } from "./MarketOverview";
import "../styles/MarketBoard.css";

type SortKey = "product" | "ask" | "vs" | "qty" | "days";
type Sort = { key: SortKey; dir: 1 | -1 };

const SESSION_NAME = { MORNING: "Morning", MIDDAY: "Midday", AFTERNOON: "Afternoon" } as const;
const money = (value: number) => value.toLocaleString("en-GB");
const signed = (value: number, digits = 2) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}%`;
const toneOf = (value?: number) => (value === undefined || Math.abs(value) < 0.005 ? "flat" : value > 0 ? "up" : "down");
const productName = (row: Pick<AskRow, "crop" | "variety">) => [row.crop, row.variety].filter(Boolean).join(" · ");

function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

/** Counts down to when the next session stops taking orders. Its own component: it ticks every second. */
function NextSession() {
  const now = useNow(1000);
  const slot = upcomingSlot(now);
  const left = slot.cutoff - now;
  return (
    <div>
      <dt>Next session · {SESSION_NAME[slot.type]}</dt>
      <dd>
        {left > 0 ? (
          <>
            orders close in <span className="is-flat">{clock(left)}</span>
          </>
        ) : (
          <>matching at {formatTime(slot.scheduled)}</>
        )}
      </dd>
    </div>
  );
}

function SortHead({ label, sortKey, sort, onSort, left }: { label: string; sortKey: SortKey; sort: Sort; onSort: (key: SortKey) => void; left?: boolean }) {
  const active = sort.key === sortKey;
  return (
    <th scope="col" className={left ? "mb-left" : undefined} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button type="button" className={active ? "mb-sort is-active" : "mb-sort"} onClick={() => onSort(sortKey)}>
        {label}
        {active && (sort.dir === 1 ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />)}
      </button>
    </th>
  );
}

export function MarketBoard({
  rows,
  stats,
  crop,
  onCrop,
  position,
}: {
  rows: AskRow[];
  stats: CropStat[];
  /** Selected product, or "" for all. */
  crop: string;
  onCrop: (crop: string) => void;
  /** The signed-in buyer's own open buy orders for the selected product. */
  position?: { orders: number; kg: number };
}) {
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState<Sort>({ key: "product", dir: 1 });

  const totals = useMemo(() => {
    const supply = stats.reduce((sum, stat) => sum + stat.supply, 0);
    const demand = stats.reduce((sum, stat) => sum + stat.demand, 0);
    const up = stats.filter((stat) => toneOf(stat.changePct) === "up").length;
    const down = stats.filter((stat) => toneOf(stat.changePct) === "down").length;
    return { supply, demand, up, down, flat: stats.length - up - down };
  }, [stats]);

  const shown = useMemo(() => {
    const order = new Map(stats.map((stat, index) => [stat.crop, index]));
    const pick: Record<SortKey, (row: AskRow) => number> = {
      product: (row) => order.get(row.crop) ?? 99,
      ask: (row) => row.ask,
      vs: (row) => row.vsReference ?? Number.POSITIVE_INFINITY,
      qty: (row) => row.remaining,
      days: (row) => row.daysLeft,
    };
    return rows
      .filter((row) => (!crop || row.crop === crop) && (!verifiedOnly || row.verified))
      .sort((a, b) => (pick[sort.key](a) - pick[sort.key](b)) * sort.dir || a.ask - b.ask || a.priorityTime - b.priorityTime);
  }, [rows, stats, crop, verifiedOnly, sort]);

  const onSort = (key: SortKey) => setSort((current) => (current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  return (
    <section className="mb-board" aria-labelledby="mb-title">
      <header className="mb-strip">
        <div className="mb-strip-title">
          <h2 id="mb-title">Market board</h2>
          <small>Sellers' asking prices · matched in sessions</small>
        </div>
        <dl className="mb-stats">
          <div>
            <dt>Offered</dt>
            <dd>{kg(totals.supply)}</dd>
          </div>
          <div>
            <dt>Waiting to buy</dt>
            <dd>{kg(totals.demand)}</dd>
          </div>
          <div>
            <dt>Products ↑ / = / ↓</dt>
            <dd>
              <span className="is-up">{totals.up}</span> / <span className="is-flat">{totals.flat}</span> / <span className="is-down">{totals.down}</span>
            </dd>
          </div>
          <NextSession />
        </dl>
      </header>

      <MarketOverview stats={stats} onPick={onCrop} />

      <div className="mb-toolbar">
        <div className="mb-chips" role="group" aria-label="Product">
          <button type="button" className={!crop ? "mb-chip is-active" : "mb-chip"} onClick={() => onCrop("")}>
            All <span>{rows.length}</span>
          </button>
          {stats
            .filter((stat) => stat.offers > 0 || stat.crop === crop)
            .map((stat) => (
              <button key={stat.crop} type="button" className={crop === stat.crop ? "mb-chip is-active" : "mb-chip"} onClick={() => onCrop(stat.crop)}>
                {stat.crop} <span>{stat.offers}</span>
              </button>
            ))}
        </div>
        <label className="mb-check">
          <input type="checkbox" checked={verifiedOnly} onChange={(event) => setVerifiedOnly(event.target.checked)} /> Verified quality only
        </label>
      </div>

      {crop && position && position.orders > 0 && (
        <p className="mb-position">
          Your open buy orders for <strong>{crop}</strong>: <strong>{kg(position.kg)}</strong> in {position.orders} order{position.orders === 1 ? "" : "s"}.{" "}
          <Link to="/buyer/orders">Manage orders</Link>
        </p>
      )}

      <div className="mb-table-wrap">
        <table className="mb-table">
          <thead>
            <tr>
              <th scope="col" className="mb-left">Seller</th>
              <SortHead label="Product" sortKey="product" sort={sort} onSort={onSort} left />
              <SortHead label="Ask ₫/kg" sortKey="ask" sort={sort} onSort={onSort} />
              <SortHead label="vs last" sortKey="vs" sort={sort} onSort={onSort} />
              <SortHead label="Qty kg" sortKey="qty" sort={sort} onSort={onSort} />
              <SortHead label="Fresh for" sortKey="days" sort={sort} onSort={onSort} />
              <th scope="col" className="mb-left">Quality</th>
              <th scope="col" className="mb-left">Ships from</th>
              <th scope="col"><span className="mb-sr">Buy</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
              const tone = toneOf(row.vsReference);
              const buy = new URLSearchParams({ crop: row.crop, grade: row.grade, price: String(row.ask), qty: String(row.remaining), ...(row.variety ? { variety: row.variety } : {}) });
              return (
                <tr key={row.code} className="mb-row">
                  <th scope="row" className="mb-left">
                    <Seller name={row.seller} />
                  </th>
                  <td className="mb-left">
                    <span className="mb-name">{productName(row)}</span>
                    <small>{GRADE_LABEL[row.grade]}</small>
                  </td>
                  <td className="mb-last">{money(row.ask)}</td>
                  <td className={`is-${tone}`} title={row.reference ? `Last session: ${money(row.reference)} ₫/kg` : "No session price for this product yet"}>
                    {row.vsReference === undefined ? "—" : signed(row.vsReference)}
                  </td>
                  <td>{money(row.remaining)}</td>
                  <td className={row.daysLeft <= 1 ? "is-down" : row.daysLeft <= 3 ? "is-flat" : undefined}>{row.daysLeft <= 0 ? "Today" : `${row.daysLeft} d`}</td>
                  <td className="mb-left">
                    <span className="mb-tags">
                      {row.verified && (
                        <span className="mb-tag is-verified" title="Quality documents checked">
                          <BadgeCheck size={12} aria-hidden="true" /> Verified
                        </span>
                      )}
                      {row.certifications.map((cert) => (
                        <span key={cert} className="mb-tag">{cert}</span>
                      ))}
                      {row.auctionCode && (
                        <span className="mb-tag is-auction" title="This lot is also up for auction">
                          <Gavel size={12} aria-hidden="true" /> Auction
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="mb-left mb-muted">{zoneLabel(row.zone)}</td>
                  <td>
                    <Link
                      to={`/buyer/orders/new?${buy.toString()}`}
                      className="mb-buy"
                      data-agent={`Buy ${productName(row)} from ${row.seller}`}
                      title={`Place a buy order for ${productName(row)}, prefilled with this ask`}
                    >
                      Buy <ArrowRight size={13} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && (
          <p className="mb-empty">
            {crop ? `No seller is offering ${crop} right now.` : "No seller is offering anything right now."} Place a buy order: it waits in the book and matches when supply arrives.
          </p>
        )}
      </div>
      <p className="mb-foot">
        Ask = the lowest price the seller will take. A buy order joins the next session; it can match when your price is at or above the ask, and every trade in a session is at one clearing price, so a higher bid never pays more than that price.
      </p>
    </section>
  );
}
