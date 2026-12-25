import { C } from "../../ClimbMatchCore.jsx";

export interface RateClimbPanelProps {
  id: string;
  /** Your own rating now, 0 when you have not rated this climb. */
  mine: number;
  /** A star was picked: 1-5, or null to take your rating away. */
  onPick: (stars: number | null) => void;
}

/**
 * The five stars the action row's Rate button opens, right under the row: a tap casts your vote (or changes it),
 * and *Remove my rating* takes it back. Picking the star you already gave keeps it. Reads `C` at render time.
 */
export default function RateClimbPanel({ id, mine, onPick }: RateClimbPanelProps) {
  return <div id={id} role="group" aria-label="Your rating" style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px 8px", marginBottom: 12, textAlign: "center" }}>
    <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{mine ? "Your rating" : "How good is this climb?"}</div>
    <div style={{ display: "flex", justifyContent: "center", gap: 4, marginTop: 4 }}>{[1, 2, 3, 4, 5].map(function (n) {
      return <button key={n} type="button" onClick={function () { onPick(n); }} aria-label={"Rate " + n + " star" + (n === 1 ? "" : "s")} aria-pressed={n <= mine} style={{ width: 48, height: 48, padding: 0, background: "none", border: "none", cursor: "pointer", fontSize: 30, lineHeight: 1, color: n <= mine ? C.amber : C.textMuted }}>{"★"}</button>;
    })}</div>
    {mine ? <button type="button" onClick={function () { onPick(null); }} style={{ minHeight: 44, padding: "8px 12px", background: "none", border: "none", cursor: "pointer", color: C.blue, fontSize: 12.5, fontWeight: 700 }}>Remove my rating</button> : null}
  </div>;
}
