// A seller shown the same way on every buyer screen: initials in a coloured disc, the name (opens the
// seller's card), then rating and region underneath.
import { BadgeCheck, Star } from "lucide-react";
import { usePartyParam } from "@/components/parties/usePartyParam";
import { initials } from "@/components/profile/profileStore";
import { useParty } from "@/lib/parties";
import "../styles/Seller.css";

/** A stable hue per name, so the same seller always has the same colour. */
const hue = (name: string) => [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);

export function Seller({ name, size = 34 }: { name: string; size?: number }) {
  const party = useParty(name);
  const { open } = usePartyParam();
  const rated = party?.rating !== undefined;
  return (
    <span className="sl">
      <span className="sl-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ["--sl-h" as string]: hue(name) }} aria-hidden="true">
        {initials(name)}
      </span>
      <span className="sl-text">
        <button type="button" className="sl-name" onClick={() => open(name, "supplier")} title={`About ${name}`}>
          {name}
        </button>
        <span className="sl-meta">
          {party?.verified && <BadgeCheck size={13} className="sl-verified" aria-label="Verified seller" />}
          {rated ? (
            <span className="sl-rating">
              <Star size={12} aria-hidden="true" /> {party.rating!.toFixed(1)}
              {party.ratingCount ? <small>({party.ratingCount})</small> : null}
            </span>
          ) : (
            <span>New seller</span>
          )}
          {party?.region && <span className="sl-region">{party.region}</span>}
        </span>
      </span>
    </span>
  );
}
