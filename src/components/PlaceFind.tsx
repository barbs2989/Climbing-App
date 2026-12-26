import { Suspense } from "react";
import type { ComponentProps } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import ScreenSkeleton from "./ScreenSkeleton.tsx";
import { PartnerSearch } from "../../lib/lazyScreens.js";

type PartnerSearchProps = ComponentProps<typeof PartnerSearch>;
/** Everything Crews › Find hands its search that does not depend on the place: the crews, the climber cards' actions, your listings. App builds it once (`findKit`) and the route and area pages pass it down unchanged. */
export type PlaceFindKit = Omit<PartnerSearchProps, "place" | "onStartHere">;
/** The one place this search is set to: a climb (peak and alpine routes), or an area (a crag, wall, range…; a crag route's own crag). */
/** `skillRoute`: the route whose page this is, so the cards show the skills it asks for. Set for a crag route too, whose search is its crag. */
export type PlaceFindPlace = { skillRoute?: { discipline?: string | null; partnerRequirements?: unknown } | null } & (
  | { mode: "route"; route: { id: string; name: string; [k: string]: unknown }; limit?: number }
  | { mode: "area"; area: { id: string; name: string; areaType?: string | null }; limit?: number });
/** What Start a crew here hands back: the climb or the area, as Crews › Find hands it to App. */
export type PlaceFindStart = { kind: "route"; route: { id: string; name: string } } | { kind: "area"; area: { id: string; name: string; areaType?: string | null } } | null;

interface PlaceFindProps {
  kit: PlaceFindKit;
  place: PlaceFindPlace;
  /** Start a crew here; left out (signed out, or you already have a crew on this climb) and the offer is not drawn. */
  onStartHere?: ((p: PlaceFindStart) => void) | null;
  /** Opens Crews › Find on this place, with its Search by and every other choice. */
  onSeeMore?: (() => void) | null;
}

/**
 * CREWS › FIND, SET TO ONE PLACE (owner 2026-12-02, PR 3 of the Crews redesign): the route page's Find tab and the area
 * page's Partners here draw the same search as the Crews tab -- open crews first, then climbers, then Start a crew here,
 * with the same cards -- locked to that climb or area, and a link to the full search. Since 2026-12-25 (owner note) it draws no
 * listed-places row, no Discipline box and no Distance box: the climber is already on the place. When, Sort and Filters stay.
 */
export default function PlaceFind({ kit, place, onStartHere, onSeeMore }: PlaceFindProps) {
  const key = place.mode === "route" ? "r:" + place.route.id : "a:" + place.area.id;
  return <div data-cm-place-find={place.mode}>
    <Suspense fallback={<ScreenSkeleton C={C} label="Loading crews and climbers…"/>}>
      <PartnerSearch key={key} {...kit} place={{ ...place, seeMore: !!onSeeMore }} onStartHere={onStartHere || undefined}/>
    </Suspense>
    {onSeeMore ? <button type="button" onClick={onSeeMore} style={{ width: "100%", minHeight: 44, marginTop: 20, marginBottom: 12, padding: "12px 16px", borderRadius: 12, border: "1px solid " + C.border, background:"transparent", color: C.text, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>See more in Crews</button> : null}
  </div>;
}
