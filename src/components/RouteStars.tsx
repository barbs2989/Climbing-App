import Stars from "./Stars.tsx";
import { C } from "../../ClimbMatchCore.jsx";

export interface RouteStarsProps {
  /** The climbers' average, 0-5 (0 with no votes). */
  avg: number;
  /** How many climbers it comes from, one vote each. */
  votes: number;
  /** Phone: small, with no box, at the end of the chip row. Website: boxed at the top right of the header. */
  compact: boolean;
}

/**
 * The route header's stars: the rating climbers gave this climb, drawn, with the vote count under it. READ-ONLY
 * (owner, 2026-12-23): your own vote is cast from the action row's Rate button (RateClimbPanel). Mountain Project
 * keeps the two apart the same way. Reads `C` at render time.
 */
export default function RouteStars({ avg, votes, compact }: RouteStarsProps) {
  const count = votes + " vote" + (votes === 1 ? "" : "s");
  // An average whose count has not loaded is drawn without one, never as "No votes".
  const under = votes ? count : avg > 0 ? null : "No votes";
  const say = avg > 0 ? "Rated " + avg.toFixed(1) + " out of 5 stars" + (votes ? ", " + count : "") : "No votes yet";
  return <div role="img" aria-label={say} title={say} data-cm-route-stars="" style={{ position: "relative", zIndex: 6, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, flexShrink: 0, lineHeight: 1, whiteSpace: "nowrap", ...(compact ? { marginLeft: "auto", padding: "4px 0" } : { alignSelf: "flex-end", background: "rgba(18,17,15,0.66)", borderRadius: 11, padding: "7px 10px", border: "1px solid rgba(255,255,255,0.16)" }) }}>
    <span aria-hidden="true" style={{ letterSpacing: 1 }}><Stars n={avg} size={compact ? 14 : 17} outOf={5} /></span>
    {under ? <span aria-hidden="true" style={{ color: compact ? C.textMuted : "rgba(255,255,255,0.85)", fontSize: 11.5, fontWeight: compact ? 500 : 700 }}>{under}</span> : null}
  </div>;
}
