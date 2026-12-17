// WHERE THE CLIMB IS, ON A ROUTE MAP THAT HAS PINS OF ITS OWN (owner, 2026-12-16: "for all types the
// parking lot, trailhead, crag location or summit"; then "do we need to be more concise and accurate
// about placements?"). The route map draws the climb's AREA point (the peak, or the crag) as a pin of that
// type when the route has no pin of its own for that place. This decides WHETHER, and it is the one
// rule: GPXMap draws through it and scripts/oneoff/audit-map-anchor-pins.mjs measures through it.
//
// Measured on the whole catalog (2026-12-16 snapshot) before these limits existed:
//   * 147 routes had the area point within 150 m of a pin already drawn: Denali's West Buttress and
//     ~90 other peak routes filed under a CRAG-typed area got a Crag glyph ON their own Summit pin, and
//     ~40 crags whose stored point is really their parking or a junction drew a second pin there.
//   * Every crag point 2 km or more from its route belonged to a GROUPING area ("Alpine and Technical
//     Traverses", 21 km from the Ptarmigan Traverse) or a peak filed as a crag: not a place at all.
//   * Summits 5-12 km from a route's lone trailhead pin are right (Rainier from Mowich, Adams, Big Snow);
//     the one summit 19 km out was a boulder problem filed under Mount Rainier.
// So: a Summit pin already stands for the place on either kind of map; nothing is added on top of a pin
// (150 m, the map's own nearWp window); and the point must be near enough to be THIS route's: a crag
// within 3 km of the route's own pins, track or trailhead, a summit within 15 km.

export const ANCHOR_SAME_PLACE_M = 150;
export const ANCHOR_MAX_M = { Summit: 15000, Crag: 3000 };

const R = 6371000, rad = Math.PI / 180;
/** Great-circle metres between [lat, lng] pairs. */
export function metres(a, b) {
  const x = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/**
 * @param {{ type: "Summit" | "Crag", area: { lat: number, lng: number } | null,
 *   pins: ReadonlyArray<{ lat: number, lng: number, type: string }>,
 *   track?: ReadonlyArray<ReadonlyArray<number>> | null,
 *   trailhead?: { lat: number, lng: number } | null }} q
 *   `pins` are the PLACED waypoints with their type already normalised (core's wpType); `trailhead` the
 *   trailhead or parking point the map draws beside them.
 * @returns {{ draw: boolean, why: "no-area" | "no-content" | "has-own-pin" | "on-a-pin" | "too-far" | "ok", nearestM: number | null }}
 */
export function mapAnchor({ type, area, pins, track, trailhead }) {
  if (!area || !Number.isFinite(Number(area.lat)) || !Number.isFinite(Number(area.lng))) return { draw: false, why: "no-area", nearestM: null };
  const own = type === "Summit" ? ["Summit", "Topout"] : ["Crag", "Base", "Summit", "Topout"];
  if (pins.some((w) => own.indexOf(w.type) >= 0)) return { draw: false, why: "has-own-pin", nearestM: null };
  const at = [Number(area.lat), Number(area.lng)];
  const pts = pins.map((w) => [Number(w.lat), Number(w.lng)]);
  if (trailhead) pts.push([Number(trailhead.lat), Number(trailhead.lng)]);
  const pinNearest = pts.reduce((m, p) => Math.min(m, metres(p, at)), Infinity);
  let nearest = pinNearest;
  for (const p of track || []) nearest = Math.min(nearest, metres([Number(p[0]), Number(p[1])], at));
  if (!Number.isFinite(nearest)) return { draw: false, why: "no-content", nearestM: null };
  if (pinNearest < ANCHOR_SAME_PLACE_M) return { draw: false, why: "on-a-pin", nearestM: Math.round(pinNearest) };
  if (nearest > ANCHOR_MAX_M[type]) return { draw: false, why: "too-far", nearestM: Math.round(nearest) };
  return { draw: true, why: "ok", nearestM: Math.round(nearest) };
}
