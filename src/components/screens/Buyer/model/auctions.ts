import type { Auction, Bid } from "./types";

/** The signed-in buyer's live bid on an auction, if they have one. */
export const ownBid = (auction: Pick<Auction, "code">, bids: Bid[]) => bids.find((bid) => bid.auctionCode === auction.code && bid.status !== "WITHDRAWN");

/**
 * Buyers taking part: the other bidders the platform counts, plus the signed-in buyer once they bid.
 * Bids are sealed, so this number is all anyone sees of the others.
 */
export const participantCount = (auction: Pick<Auction, "code" | "otherBidders">, bids: Bid[]) => (auction.otherBidders ?? 0) + (ownBid(auction, bids) ? 1 : 0);

/** The bid to show for an auction: the live one, else the latest one the buyer withdrew. */
export const bidFor = (auction: Pick<Auction, "code">, bids: Bid[]) =>
  ownBid(auction, bids) ?? [...bids].filter((bid) => bid.auctionCode === auction.code).sort((a, b) => b.submittedAt - a.submittedAt)[0];
