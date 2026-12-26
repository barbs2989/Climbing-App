import { C } from "../../ClimbMatchCore.jsx";
import { TYPE } from "../../lib/scale.js";

export interface DayMarkPerson {
  id: string | number;
  /** The name under the mark: "You", or the name the climber shows. */
  name: string;
  /** Two letters for the mark itself. */
  mark: string;
  /** They can make this day. */
  yes: boolean;
  /** The climber looking at the screen. */
  me: boolean;
  /** Their place for this day ("1st", "Backup"), when they gave one. */
  rank: string | null;
}
export interface DayMarksProps {
  people: ReadonlyArray<DayMarkPerson>;
  /** The climber has just tapped I can make it on this day: their mark slides in. */
  slide: boolean;
}

/**
 * Who can make a proposed day, as round marks (owner 2026-12-26, the "alive and interactive" mock-ups: "do rest").
 * Everyone the day waits on has a mark: solid once they can make it (the climber's own edged in orange, their own
 * answer), dashed and dim until then, with their name and their place for the day beneath. The climber's own mark
 * slides in beside the others when they tap I can make it, once; under reduced motion it is simply there.
 */
export default function DayMarks({ people, slide }: DayMarksProps) {
  return (
    <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0, display: "flex", gap: 8, flexWrap: "wrap" }}>
      {people.map(p => (
        <li key={p.id} aria-label={p.name + (p.yes ? ": can make it" + (p.rank ? ", " + p.rank : "") : ": no answer yet")} style={{ width: 56, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, animation: p.me && p.yes && slide ? "cm-slot .3s ease-out" : undefined }}>
          <span aria-hidden="true" style={{ width: 36, height: 36, boxSizing: "border-box", borderRadius: "50%", background: p.yes ? C.surface : "transparent", border: p.yes ? "2px solid " + (p.me ? C.brand : C.textMuted) : "1px dashed " + C.border, display: "flex", alignItems: "center", justifyContent: "center", fontSize: TYPE.xs, fontWeight: 600, color: p.yes ? C.text : C.textMuted }}>{p.mark}</span>
          <span aria-hidden="true" style={{ maxWidth: "100%", fontSize: TYPE.xs, fontWeight: 600, color: p.yes ? C.text : C.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
          {p.yes && p.rank ? <span aria-hidden="true" style={{ fontSize: TYPE.micro, color: C.textMuted, whiteSpace: "nowrap" }}>{p.rank}</span> : null}
        </li>
      ))}
    </ul>
  );
}
