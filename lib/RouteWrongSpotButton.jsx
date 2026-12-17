// "Wrong place?" for ONE CLIMB (owner note, 2026-12: ice, mixed and dry-tooling climbs were filed
// under discipline areas, not the place they are on, and climbers should be able to say a climb is
// in the wrong spot). The same claim as an area's (0372, kind 'area_placement'), filed with the
// climb's route_id beside the area it sits in now; the owner reads it in Wrong place claims on the
// Review desk and moves the climb by hand. Nothing on the page changes.
import { useState } from "react";
import AreaWrongSpot from "./AreaWrongSpot.jsx";
import { submitRoutePlacementClaim } from "./db";
import { BTN } from "./buttonStyles.js";

/** @param {{ route: { id: string, name?: string, mountainId?: string | null }, areaName?: string | null, C: any }} props */
export default function RouteWrongSpotButton({ route, areaName, C }) {
  const [open, setOpen] = useState(false);
  if (!route || !route.id) return null;
  const area = { id: route.mountainId || null, name: areaName || null };
  return <>
    <button onClick={() => setOpen(true)} aria-label={"Wrong place? Tell us where this climb belongs" + (route.name ? " (" + route.name + ")" : "")}
      style={{ ...BTN, width: "100%", marginTop: 10, border: "1px solid " + C.border, background: C.surface, color: C.textSub }}>
      {"Wrong place? Tell us where this climb belongs"}
    </button>
    {open ? <AreaWrongSpot area={area} route={route} C={C} onClose={() => setOpen(false)}
      onSubmit={(note, place) => submitRoutePlacementClaim(route.id, route.mountainId || null, note, place)} /> : null}
  </>;
}
