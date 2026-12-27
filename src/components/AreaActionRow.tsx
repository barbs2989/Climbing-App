import { useState } from "react";
import RouteFinderInline from "./RouteFinderInline.tsx";
import type { RouteFinderInlineProps } from "./RouteFinderInline.tsx";
import Chevron from "./Chevron.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

export interface AreaActionRowProps {
  C: typeof Palette;
  /** Climbs under this area; with none there is nothing to find, so the finder chip is not drawn. null = not known
      (the area's full row failed to load): the chip stays, since the finder reads the climbs itself. */
  routeCount: number | null;
  /** Opens the Route finder screen (no preset). */
  onFinder: () => void;
  /** Website: the discipline list for the inline form; empty = the chip opens the finder screen instead. */
  inlineDiscs?: string[];
  myGrades?: RouteFinderInlineProps["myGrades"];
  onFindInline?: RouteFinderInlineProps["onFind"];
  /** How many of the climber's objectives are in this area or anywhere below it; null while unknown. */
  objectivesHere: number | null;
  onObjectives: () => void;
  /** Opens the area map. Absent on a peak (owner, 2026-12-24): no Map button, and the others share the row. */
  onNear?: () => void;
  /** Phone only: section padding/rule come from the sheet; first = no top rule. */
  first?: boolean;
}

// ONE aligned row, directly under the page header since 2026-12-26 (it was under the description) (owner, 2026-11-11: "a route finder box right below that with the number
// of objectives ... clickable in a nice aligned one row"). Route finder · ★ Objectives · Map: THREE EQUAL buttons,
// one third of the row each, 48px tall, all in the solid blue (owner, 2026-11-18: "map button is small compared to
// route finder and objectives. Make all those buttons the same size ... make all 3 of those buttons stand out more";
// Map used to be content-width, and it and Objectives were grey outlines). On the website the finder chip opens the inline form under the row rather than leaving the page.
// NOT ORANGE (owner, 2026-11-24: "i dont like the orange boxes for route finder, objectives, map on areas pages"): the
// warm palette made C.actionSolid a burnt orange, so the row wears the palette's BLUE instead -- the dark blue fill under
// a light-blue edge, in the text colour -- and keeps the size and shadow that make the three stand out.
// Mountain Project keeps a ~300px Route Finder form always open on its area pages; here it is one tap away.
export default function AreaActionRow({ C, routeCount, onFinder, inlineDiscs, myGrades, onFindInline, objectivesHere, onObjectives, onNear, first }: AreaActionRowProps) {
  const [inlineOpen, setInlineOpen] = useState(false);
  const inline = !!(inlineDiscs && inlineDiscs.length && onFindInline);
  const chip = { boxSizing: "border-box" as const, flex: "1 1 0", minWidth: 0, minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap" as const, alignContent: "center", gap: "0 4px", padding: "4px 4px", borderRadius: 11, border: "1px solid " + C.blue, background: C.blueBg, color: C.text, fontSize: 14, fontWeight: 800, lineHeight: 1.2, textAlign: "center" as const, cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.35)" };
  const objLabel = objectivesHere == null ? "Objectives" : objectivesHere + " objective" + (objectivesHere !== 1 ? "s" : "") + " here";
  // THE COUNT IS PART OF THE BUTTON (owner, 2026-12-26: "It should also have a number on the number of objectives saved
  // on the box for that area and what's below that area"). It was a small badge on the corner, drawn only above zero. It
  // takes the star's place, so the label fits a phone's ~115px button; a known 0 is printed, an unknown count is the star.
  return <div style={{ padding: "12px 16px", borderTop: first ? "none" : "1px solid " + C.border }}>
    <div role="group" aria-label="Find climbs here" style={{ display: "flex", gap: 8 }}>
      {routeCount == null || routeCount > 0 ? <button onClick={() => (inline ? setInlineOpen(o => !o) : onFinder())} aria-expanded={inline ? inlineOpen : undefined} style={{ ...chip, minHeight: 48 }}>
        <span>{"Route finder"}</span>
        {inline ? <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron open={inlineOpen} size={13} color={"currentColor"} /></span> : null}
      </button> : null}
      <button onClick={onObjectives} aria-label={objectivesHere == null ? "My objectives in this area" : objLabel + " — open them"} style={chip}>
        {objectivesHere == null ? <span aria-hidden="true" style={{ flexShrink: 0 }}>{"★"}</span>
          : <span aria-hidden="true" data-objectives-here={objectivesHere} style={{ flexShrink: 0, boxSizing: "border-box", minWidth: 20, padding: "0 4px", borderRadius: 12, background: objectivesHere ? C.amber : "transparent", color: objectivesHere ? C.onBright : C.text, border: "1px solid " + (objectivesHere ? C.amber : C.blue), fontSize: 12, fontWeight: 800, lineHeight: "18px", textAlign: "center" }}>{objectivesHere.toLocaleString()}</span>}
        <span>{"Objectives"}</span>
      </button>
      {onNear ? <button onClick={onNear} style={chip}>{"Map"}</button> : null}
    </div>
    {inline && inlineOpen && inlineDiscs && onFindInline ? <div style={{ marginTop: 12 }}><RouteFinderInline discs={inlineDiscs} myGrades={myGrades ?? null} onFind={onFindInline} C={C} /></div> : null}
  </div>;
}
