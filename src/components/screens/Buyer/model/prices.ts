import { zoneLabel } from "./catalog";
import { DAY, todayIso } from "./time";
import type { Auction, BookOrder, BuyOrder, ClearingPrice, QualityGrade, SupplyLot } from "./types";

/** Latest published price per group, newest first. */
export function latestPrices(prices: ClearingPrice[]) {
  const seen = new Map<string, ClearingPrice>();
  for (const price of [...prices].sort((a, b) => b.at - a.at)) {
    const key = [price.crop, price.variety ?? "*", price.grade, price.zone].join("|");
    if (!seen.has(key)) seen.set(key, price);
  }
  return [...seen.values()];
}

/** "Ho Chi Minh City area" once in a heading, instead of on every row, when all rows share a zone. */
export function priceZoneNote(prices: ClearingPrice[]) {
  const zones = new Set(prices.map((price) => price.zone));
  return zones.size === 1 ? `Delivered to ${zoneLabel([...zones][0])}` : "All delivery zones";
}

/** One sell order on the market board: a seller's offer of kilograms of a lot at an asking price. */
export type AskRow = {
  code: string;
  lotCode?: string;
  seller: string;
  crop: string;
  variety?: string;
  grade: QualityGrade;
  /** Shipping zone. */
  zone: string;
  ask: number;
  remaining: number;
  certifications: string[];
  /** The lot's quality documents were checked, not only declared. */
  verified: boolean;
  /** Last day the goods are offered, and whole days from today until then. */
  until: string;
  daysLeft: number;
  /** Last clearing price of the same product and grade, and the ask against it in %. */
  reference?: number;
  vsReference?: number;
  priorityTime: number;
  auctionCode?: string;
};

/**
 * Last published clearing price that applies to an offer: same product and grade, and the same
 * variety when the price names one. Prices are published per delivery zone, so the zone is not compared.
 */
function referenceFor(prices: ClearingPrice[], crop: string, variety: string | undefined, grade: QualityGrade) {
  return latestPrices(prices).find((price) => price.crop === crop && price.grade === grade && (!price.variety || price.variety === variety))?.price;
}

/** Sell orders still open today, one row each (the order book's sell side), with the lot's quality marks. */
export function askRows(book: BookOrder[], lots: SupplyLot[], prices: ClearingPrice[], auctions: Auction[]): AskRow[] {
  const today = todayIso();
  return book
    .filter((order) => order.side === "SELL" && order.remaining > 0 && order.until >= today)
    .map((order) => {
      const lot = lots.find((item) => item.code === order.lotCode);
      const variety = order.variety ?? lot?.variety;
      const reference = referenceFor(prices, order.crop, variety, order.grade);
      const auction = auctions.find((item) => item.lotCode === order.lotCode && (item.status === "ACTIVE" || item.status === "SCHEDULED"));
      return {
        code: order.code,
        lotCode: order.lotCode,
        seller: order.owner,
        crop: order.crop,
        variety,
        grade: order.grade,
        zone: order.zone,
        ask: order.limitPrice,
        remaining: order.remaining,
        certifications: order.certifications,
        verified: lot?.qualityEvidence === "DOCUMENT_VERIFIED",
        until: order.until,
        daysLeft: Math.round((Date.parse(`${order.until}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY),
        reference,
        vsReference: reference ? ((order.limitPrice - reference) / reference) * 100 : undefined,
        priorityTime: order.priorityTime,
        auctionCode: auction?.code,
      };
    });
}

/** Per product: what is offered, what is wanted, and how the price moved. For the overview charts. */
export type CropStat = {
  crop: string;
  /** Kilograms offered on the board. */
  supply: number;
  offers: number;
  /** Kilograms buyers are waiting to buy: other buyers' open orders and the signed-in buyer's own. */
  demand: number;
  /** Supply ÷ demand; below 1 the product is scarce. Undefined when nobody is waiting to buy. */
  ratio?: number;
  /** Volume-weighted last clearing price, and its change from the session before (%, 0 when unknown). */
  last?: number;
  changePct: number;
  /** Kilograms matched in the published sessions. */
  volume: number;
};

const orderIsOpen = (order: BuyOrder) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED";

export function cropStats(prices: ClearingPrice[], book: BookOrder[], ownOrders: BuyOrder[], rows: AskRow[]): CropStat[] {
  const crops = new Set<string>([...prices.map((price) => price.crop), ...rows.map((row) => row.crop)]);
  return [...crops]
    .map((crop) => {
      const supplyRows = rows.filter((row) => row.crop === crop);
      const supply = supplyRows.reduce((sum, row) => sum + row.remaining, 0);
      const demand =
        book.filter((order) => order.side === "BUY" && order.crop === crop).reduce((sum, order) => sum + order.remaining, 0) +
        ownOrders.filter((order) => order.crop === crop && orderIsOpen(order)).reduce((sum, order) => sum + order.remaining, 0);

      // One series per variety, grade and zone; the product moves as the volume-weighted mean of them.
      const series = new Map<string, ClearingPrice[]>();
      for (const price of prices.filter((item) => item.crop === crop).sort((a, b) => a.at - b.at)) {
        const key = [price.variety ?? "*", price.grade, price.zone].join("|");
        series.set(key, [...(series.get(key) ?? []), price]);
      }
      let weight = 0;
      let lastSum = 0;
      let moveSum = 0;
      let moveWeight = 0;
      for (const history of series.values()) {
        const latest = history[history.length - 1];
        weight += latest.volume;
        lastSum += latest.price * latest.volume;
        const previous = history[history.length - 2];
        if (previous) {
          moveSum += ((latest.price - previous.price) / previous.price) * 100 * latest.volume;
          moveWeight += latest.volume;
        }
      }
      return {
        crop,
        supply,
        offers: supplyRows.length,
        demand,
        ratio: demand > 0 ? supply / demand : undefined,
        last: weight ? Math.round(lastSum / weight) : undefined,
        changePct: moveWeight ? moveSum / moveWeight : 0,
        volume: prices.filter((price) => price.crop === crop).reduce((sum, price) => sum + price.volume, 0),
      };
    })
    .sort((a, b) => b.volume - a.volume || b.supply - a.supply);
}
