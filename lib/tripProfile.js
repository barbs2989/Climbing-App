// The TRIP PROFILE: every leg of a route between its own waypoints, timed, measured and
// reconciled with the route's totals (owner note, 2026-10-25: "each leg of the route in the plan
// section to be detailed on timing ... it also must match up among sections").
//
// WHERE EACH NUMBER COMES FROM. A waypoint has a place but no distance or climb between it and the
// next, so the legs are measured on the route's own recorded track: each waypoint snaps to its
// nearest vertex, and the track between two snapped vertices is that leg. Its distance is the
// track length between them. Its climb is the rises of the track's own elevations when the track
// carries them, else the change in height between the two pins when both store one. Nothing is
// invented: a leg with no track under it has no row at all, and a leg whose climb cannot be
// measured shows its distance and time only.
//
// THE TOTALS ARE THE ROUTE'S OWN. The legs carry no totals of their own. The trailhead-to-summit
// figures (distance, gain, time up) and the summit-to-trailhead figures (distance, drop, time down)
// are the ones GETTING THERE and the DESCENT strip print, and the legs are a SPLIT of them:
// distance and climb by the measurement above, time by the walk model applied leg by leg. So the
// legs always add up to the figures on the other sections, and a leg can never disagree with them.
import { FT_PER_M, KM_PER_MI } from "./unitFactors.js";
import { scarfHrs, trailheadPoint } from "../ClimbMatchCore.jsx";
import { REST_PER_MOVING_HR, PARTY_PACE } from "./planTimes.js";
import { metresBetween } from "./geo.js";
import { pointOf, recordedTrackPts } from "./track.js";
import { approachCamp, campLegIndex } from "./camps.js";

/* A pin further than this from the track is not on it. Same as the default in lib/track.js
   (pinTolerance), so the trip profile and the track caveats agree on what "on the line" means. */
export const PROFILE_SNAP_M = 300;

const isTrailhead = w => /trailhead/i.test(String((w && w.type) || ""));
const isSummit = w => /summit|topout/i.test(String((w && w.type) || ""));
const heightOf = w => { const e = w && w.elev; if (e == null || e === "") return null; const n = Number(e); return Number.isFinite(n) ? n : null; };

// A pin's nearest vertex on the track, and how far away that vertex is.
function snap(line, p) {
  let best = Infinity, idx = -1;
  for (let i = 0; i < line.length; i++) { const d = metresBetween(p, line[i]); if (d < best) { best = d; idx = i; } }
  return { idx, m: best };
}

// Shares of a total in proportion to a list of weights. An all-zero list splits evenly.
function shareOf(ws) {
  const s = ws.reduce((a, b) => a + b, 0);
  return ws.map(w => (s > 0 ? w / s : 1 / ws.length));
}

/* A PUBLISHED APPROACH TO CAMP IS THE TIME TO CAMP (found by testing, 2026-12-30). The time to the summit used to be
   shared out over every leg by walking effort alone, so where the route publishes the walk to its camp the legs up to
   it added to another figure: North Ridge of Mount Baker read 4.6 hr to Hogsback above an Approach of 3 hr, because
   the walk took a share of the 9 hr climb. Now the legs to that camp share the approach and the legs past it share the
   rest; the way up is unchanged. Sets each leg's timeH and returns how many legs reach the camp, or null when no
   published approach ends at one of the legs (approachCamp() in lib/camps.js), and then one share covers them all. */
function shareUp(route, pt, up, weights) {
  const camp = approachCamp(route, pt);
  const n = camp ? campLegIndex(up, camp) + 1 : 0;
  const split = n > 0 && n < up.length && pt.totalH > pt.hikeH;
  const head = shareOf(weights.slice(0, split ? n : up.length)), tail = split ? shareOf(weights.slice(n)) : [];
  up.forEach((l, i) => { l.timeH = !split ? pt.totalH * head[i] : i < n ? pt.hikeH * head[i] : (pt.totalH - pt.hikeH) * tail[i - n]; });
  return split ? n : null;
}

/* Returns { legs: { up, down }, totals, climbBy, measuredBy, offTrack, unplaced, reason }. `legs` is
   null, and `reason` says why, when the route has no profile: neither a recorded track with the
   trailhead and summit pins on it nor waypoints with published distances from the trailhead. A loop or a
   point-to-point has legs UP only (`oneWay`, `legs.down` empty): its way down is another walk.
   `measuredBy` is "track" or "distances" (the waypoints' own distMi, see measureByPins).
   `climbBy` is "track" (the track's own elevations), "pins" (the heights the waypoints store), or
   null: when null, no leg prints a gain or a drop, because none could be measured.
   `pt` is planTimes() at the Full trip time settings; `geo` is tripLegGeometry() in RouteDetail.
   `up` lists the approach legs trailhead-first; `down` lists the same legs in reverse, since an out
   and back walks its own track home. */
export function tripProfile(route, pt, geo, opts) {
  const o = opts || {};
  const fit = o.fit || "intermediate", pack = o.pack != null ? o.pack : 10;
  const none = reason => ({ legs: null, totals: null, climbBy: null, measuredBy: null, offTrack: 0, unplaced: 0, wholeDayH: null, reason });
  /* A CAR-TO-CAR DAY still has legs: their distance and climb are measured like any other route's. Only the
     time cannot be split, because the one published figure is the whole outing (174 mountain routes drew an
     empty card for this alone, 2026-11-26), so every leg's time is null and `wholeDayH` carries the figure. */
  const wholeDay = !!pt.publishedIsWholeDay;
  /* A LOOP, A TRAVERSE OR A POINT TO POINT (owner, 2026-12-16: "do the rest"; 138 mountain routes drew an empty card
     for this alone). The way up is still legs between the route's own waypoints, trailhead to summit; the way down
     is a different walk, so it has no legs here (DESCENT describes it), and the route's own distance is the whole
     outing, so it is not split: each leg up is MEASURED and timed on its own figures, as a partial profile is.
     The summit must state its own distance (or sit on a recorded track): the farthest stated point of a loop may
     be on the way down, so no partial legs are drawn. */
  const oneWay = !geo.outBack;
  // The recorded track measures the legs when it can; the waypoints' own published distances from
  // the trailhead do when it cannot (no track, or its trailhead or summit pin is off the line).
  const m = measureOnTrack(route);
  const mm = m.raw ? m : measureByPins(route, oneWay ? null : geo.legKm, oneWay);
  if (!mm.raw) return none(m.reason === "no recorded track" ? mm.reason : m.reason + "; " + mm.reason);
  const { raw, climbBy } = mm;
  if (oneWay) {
    const pace = (1 + REST_PER_MOVING_HR) * (1 + PARTY_PACE * Math.max(0, Math.round(+(o.party || 2)) - 2));
    const up = raw.map(l => { const km = l.distM / 1000, cm = climbBy ? l.climbFt / FT_PER_M : 0; return { from: l.from, to: l.to, km, gainFt: climbBy ? l.climbFt : null, timeH: wholeDay ? null : scarfHrs(km, cm, 0, fit, pack) * pace }; });
    const sum = k => up.reduce((s, x) => s + (x[k] || 0), 0);
    /* THE WAY UP IS THE TIME FULL TRIP TIME PRINTS, SPLIT (owner, 2026-12-25: "anything with timing has to
       match ... for everything"). Each leg's own walk time was summed here as "Whole way up" while Full trip
       time and TRAILHEAD TO SUMMIT printed planTimes()' approach and climb: Johannesburg's Northeast Buttress
       read 6.4 hr here and 10.0 there (16 of 19 loops and traverses on the 2026-12-25 snapshot). Where
       planTimes() has a time to the summit, the legs share IT out, weighted by their own walk times, as an
       out and back's legs do; with none, they keep their own. */
    const own = wholeDay ? 0 : sum("timeH");
    const shared = !wholeDay && pt.totalH > 0 && own > 0;
    const campLegs = shared ? shareUp(route, pt, up, up.map(x => x.timeH)) : null;
    return {
      campLegs, campH: campLegs ? pt.hikeH : null,
      wholeDayH: wholeDay ? pt.tripH : null,
      legs: { up, down: [] },
      totals: { up: { km: sum("km"), gainFt: climbBy ? sum("gainFt") : null, timeH: wholeDay ? null : shared ? pt.totalH : own, floor: shared ? !pt.walkInKnown || !pt.climbKnown : false }, down: { km: 0, dropFt: null, timeH: null, floor: false } },
      climbBy, measuredBy: mm.measuredBy, offTrack: mm.offTrack || 0, unplaced: mm.unplaced || 0, reason: null,
      oneWay: true,
    };
  }
  /* A PARTIAL PROFILE IS MEASURED, NOT SPLIT: the route has no total of its own, and the legs stop short of the
     summit, so planTimes()' whole-day figures are not theirs to share out. Each leg is the walk model on its own
     published distance and climb, with the same rest and party allowance planTimes() adds to a modelled walk.
     The climbing is not in these legs; Full trip time still carries it. */
  if (mm.partial) {
    const pace = (1 + REST_PER_MOVING_HR) * (1 + PARTY_PACE * Math.max(0, Math.round(+(o.party || 2)) - 2));
    const leg = raw.map(l => ({ km: l.distM / 1000, climbM: climbBy ? l.climbFt / FT_PER_M : 0, l }));
    const up = leg.map(x => ({ from: x.l.from, to: x.l.to, km: x.km, gainFt: climbBy ? x.l.climbFt : null, timeH: wholeDay ? null : scarfHrs(x.km, x.climbM, 0, fit, pack) * pace }));
    const down = leg.slice().reverse().map(x => ({ from: x.l.to, to: x.l.from, km: x.km, dropFt: climbBy ? x.l.climbFt : null, timeH: wholeDay ? null : scarfHrs(x.km, 0, x.climbM, fit, pack) * pace }));
    const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
    /* ...unless they stop at the very camp a published approach ends at: then the approach IS this walk (shareUp). */
    const camp = wholeDay ? null : approachCamp(route, pt), own = sum(up, "timeH");
    const campLegs = camp && own > 0 && campLegIndex(up, camp) === up.length - 1 ? up.length : null;
    if (campLegs) up.forEach(x => { x.timeH = pt.hikeH * (x.timeH / own); });
    /* ON A CAR-TO-CAR DAY the partial legs carry no time either (Mt Langley's South Slopes, 2026-12-25: the walk
       to the saddle and back was timed at 10.2 hr beside a Full trip time of one 11 hr day with no approach and
       no descent of its own). The one published figure is the whole outing, as on every other whole-day profile. */
    return {
      campLegs, campH: campLegs ? pt.hikeH : null,
      wholeDayH: wholeDay ? pt.tripH : null,
      legs: { up, down },
      totals: { up: { km: sum(up, "km"), gainFt: climbBy ? sum(up, "gainFt") : null, timeH: wholeDay ? null : sum(up, "timeH"), floor: false }, down: { km: sum(down, "km"), dropFt: climbBy ? sum(down, "dropFt") : null, timeH: wholeDay ? null : sum(down, "timeH"), floor: false } },
      climbBy, measuredBy: mm.measuredBy, offTrack: 0, unplaced: mm.unplaced || 0, reason: null,
      partial: { end: raw[raw.length - 1].to },
    };
  }
  // The route's own one-way figure is the total the legs split. With none stored, the measurement is that
  // figure: the summit waypoint's published distance, or the recorded track's length from trailhead to summit
  // (GETTING THERE then prints no distance to disagree with; 26 routes had a track and stated pins but no total).
  const legKm = geo.legKm != null ? geo.legKm : raw.reduce((s, l) => s + l.distM, 0) / 1000;
  const D = raw.reduce((s, l) => s + l.distM, 0);
  if (!(D > 0)) return none("no length between the trailhead and the summit");
  const C = climbBy ? raw.reduce((s, l) => s + l.climbFt, 0) : 0;

  // The split. A leg's share of the distance, and of the climb (distance when no climb is measured).
  // Shares sum to exactly 1, so the legs sum to the route's own figures.
  const sharesD = raw.map(l => l.distM / D);
  const sharesC = raw.map(l => (climbBy && C > 0 ? l.climbFt / C : l.distM / D));
  const kmUp = sharesD.map(s => legKm * s);
  // Same for the climb: the route's own gain and drop when stored, else the waypoints' published heights.
  const ownClimb = mm.measuredBy === "distances" && climbBy ? C : null;
  const gainTot = geo.gainFt != null ? geo.gainFt : ownClimb, dropTot = geo.dropFt != null ? geo.dropFt : ownClimb;
  const gainUpFt = sharesC.map(s => (climbBy && gainTot != null ? gainTot * s : null));
  const dropFt = sharesC.map(s => (climbBy && dropTot != null ? dropTot * s : null));
  /* Time, by the walk model applied leg by leg: the same scarfHrs() planTimes() charges the whole
     route with, so a steep leg takes its share of the climb. The split is a weighting: the up
     figure and the down figure stay exactly planTimes()'s. With no climb measured the weight is the
     distance alone. */
  const climbM = raw.map(l => (climbBy ? l.climbFt / FT_PER_M : 0));
  const wDown = shareOf(raw.map((l, i) => scarfHrs(kmUp[i], 0, climbM[i], fit, pack)));

  const up = raw.map((l, i) => ({ from: l.from, to: l.to, km: kmUp[i], gainFt: gainUpFt[i], timeH: 0 }));
  const campLegs = shareUp(route, pt, up, raw.map((l, i) => scarfHrs(kmUp[i], climbM[i], 0, fit, pack)));
  // The way down walks the same legs backwards: it drops what the way up climbed.
  const down = raw.map((l, j) => {
    const i = raw.length - 1 - j;
    return { from: raw[i].to, to: raw[i].from, km: kmUp[i], dropFt: dropFt[i], timeH: pt.downH * wDown[i] };
  });
  if (wholeDay) { up.forEach(l => { l.timeH = null; }); down.forEach(l => { l.timeH = null; }); }
  return {
    campLegs, campH: campLegs ? pt.hikeH : null,
    wholeDayH: wholeDay ? pt.tripH : null,
    legs: { up, down },
    totals: {
      up: { km: legKm, gainFt: gainTot, timeH: wholeDay ? null : pt.totalH, floor: !pt.walkInKnown || !pt.climbKnown },
      down: { km: legKm, dropFt: dropTot, timeH: wholeDay ? null : pt.downH, floor: !pt.walkOutKnown },
    },
    climbBy,
    measuredBy: mm.measuredBy,
    offTrack: mm.offTrack || 0,
    unplaced: mm.unplaced || 0,
    reason: null,
  };
}

/* MEASURED ON THE RECORDED TRACK: each pin snaps to its nearest vertex, and the track between two
   snapped vertices is a leg. Returns { raw, climbBy, offTrack, measuredBy } or { reason }. */
function measureOnTrack(route) {
  // recordedTrackPts() is the one test for a track a walker actually took: a line made of the
  // route's own pins joined up is not one, and measuring legs along it would time the pins.
  const track = recordedTrackPts(route && route.gpxPts, route && route.waypoints);
  if (!track) return { reason: "no recorded track" };
  const line = track.map(pointOf);
  if (line.some(v => !v)) return { reason: "track has unreadable points" };
  // A dot-sized line is a placeholder, not a walk (the same 500 m floor lib/track.js applies).
  const lats = line.map(v => v.lat), lngs = line.map(v => v.lng);
  if (metresBetween({ lat: Math.min(...lats), lng: Math.min(...lngs) }, { lat: Math.max(...lats), lng: Math.max(...lngs) }) < 500) return { reason: "track is a placeholder" };
  const ft = Array.isArray(route.elevPts) && route.elevPts.length === line.length ? route.elevPts.map(Number) : null;
  const trackHasHeights = !!ft && ft.every(v => Number.isFinite(v));

  const pins = (route.waypoints || []).filter(w => w && pointOf(w));
  const placed = pins.map(w => Object.assign({ w }, snap(line, pointOf(w)))).filter(p => p.m <= PROFILE_SNAP_M);
  const offTrack = pins.length - placed.length;
  const th = placed.filter(p => isTrailhead(p.w)).sort((a, b) => a.m - b.m)[0];
  const sum = placed.filter(p => isSummit(p.w)).sort((a, b) => a.m - b.m)[0];
  if (!th) return { reason: "no trailhead pin on the track" };
  if (!sum || sum.idx <= th.idx) return { reason: "no summit pin on the track, after the trailhead" };

  // The waypoints between the two, in the order the track reaches them. A pin on the same vertex
  // as the one before it is the same place, so the first keeps the leg.
  const mids = placed.filter(p => !isTrailhead(p.w) && !isSummit(p.w) && p.idx > th.idx && p.idx < sum.idx).sort((a, b) => a.idx - b.idx);
  const bounds = [th];
  mids.forEach(p => { if (p.idx > bounds[bounds.length - 1].idx) bounds.push(p); });
  bounds.push(sum);

  // Each leg's length along the track, and its climb by whichever source exists.
  const raw = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const a = bounds[i].idx, b = bounds[i + 1].idx;
    let distM = 0;
    for (let k = a; k < b; k++) distM += metresBetween(line[k], line[k + 1]);
    raw.push({ from: bounds[i].w, to: bounds[i + 1].w, distM, climbFt: null });
  }
  let climbBy = null;
  if (trackHasHeights) {
    climbBy = "track";
    for (let i = 0; i < raw.length; i++) {
      let rises = 0;
      for (let k = bounds[i].idx; k < bounds[i + 1].idx; k++) { const r = ft[k + 1] - ft[k]; if (r > 0) rises += r; }
      raw[i].climbFt = rises;
    }
  } else if (bounds.every(p => heightOf(p.w) != null)) {
    climbBy = "pins";
    for (let i = 0; i < raw.length; i++) raw[i].climbFt = Math.max(0, heightOf(bounds[i + 1].w) - heightOf(bounds[i].w));
  }
  if (!(raw.reduce((s, l) => s + l.distM, 0) > 0)) return { reason: "track has no length between its pins" };
  return { raw, climbBy, offTrack, unplaced: 0, measuredBy: "track" };
}

/* A waypoint's PUBLISHED distance from the trailhead (`distMi`, the waypoint editor's distance box),
   or null. A trailhead is the start by definition, so a trailhead with no figure is at 0. */
/* THE WALK A PARTIAL PROFILE TIMES, FOR planTimes() (owner, 2026-12-25: "make it a rule that they always have to
   match ... anything with timing ... for everything"). A partial profile times the walk to the farthest stated
   waypoint from the waypoints' own distances, and planTimes() had no walk at all on such a route (it stores no
   one-way distance), so Full trip time read Approach N/A beside "Walk to Chasm Lake, 3.3 hr" (Pervertical
   Sanctuary; 906 routes on the 2026-12-25 snapshot). planTimes() now reads this and never times the approach
   or the walk out below it, so every surface that prints a time prints the profile's.
   Returns null unless tripProfile() would draw PARTIAL legs for this route; else the pair's hours before the
   party allowance, rest included ({ upH0, downH0, to }), exactly the sums the partial branch above prints. */
export function statedWalkH0(route, geo, fit, pack) {
  if (!geo || !geo.outBack) return null;
  if (measureOnTrack(route).raw) return null;
  const mm = measureByPins(route, geo.legKm, false);
  if (!mm.raw || !mm.partial) return null;
  let upH0 = 0, downH0 = 0;
  for (const l of mm.raw) {
    const km = l.distM / 1000, cm = mm.climbBy ? l.climbFt / FT_PER_M : 0;
    upH0 += scarfHrs(km, cm, 0, fit || "intermediate", pack != null ? pack : 10) * (1 + REST_PER_MOVING_HR);
    downH0 += scarfHrs(km, 0, cm, fit || "intermediate", pack != null ? pack : 10) * (1 + REST_PER_MOVING_HR);
  }
  const end = mm.raw[mm.raw.length - 1].to;
  return { upH0, downH0, to: end && end.name ? String(end.name) : null };
}
export const wpDistMi = w => { const d = w && w.distMi; if (d == null || d === "") return isTrailhead(w) ? 0 : null; const n = Number(d); return Number.isFinite(n) && n >= 0 ? n : null; };

/* MEASURED BY THE WAYPOINTS' OWN DISTANCES (owner note, 2026-11-26: "Is trip profile on all routes
   that it should be on?"). Most routes have no recorded track, and the app may not make one (a map
   line is a recorded track or nothing), but a waypoint carries a published distance from the
   trailhead and a height. The legs are then the waypoints in the order of those distances, trailhead
   to summit: a leg's length is the difference of two published distances, its climb the difference
   of two published heights. No coordinate is measured and nothing is drawn, so a camp whose distance
   and height a guidebook states is a leg end even with no pin on the map.
   Returns { raw, climbBy, unplaced, measuredBy } or { reason }. */
function measureByPins(route, legKm, noPartial) {
  const wps = (route && Array.isArray(route.waypoints) ? route.waypoints : []).filter(w => w && typeof w === "object");
  if (!wps.length) return { reason: "no waypoints" };
  const placed = wps.map(w => ({ w, d: wpDistMi(w) })).filter(p => p.d != null);
  /* A DISTANCE FROM THE TRAILHEAD IS FROM THE TRAILHEAD whether or not the list has a pin for it: 91 mountain
     routes state their camps' and summit's distances but list no Trailhead waypoint (2026-11-26). The legs
     then start at the route's own trailhead (trailheadPoint: its name, from the approach record) at 0. */
  let th = placed.filter(p => isTrailhead(p.w)).sort((a, b) => a.d - b.d)[0];
  if (!th && placed.some(p => p.d > 0)) { const tp = trailheadPoint(route); th = { w: { type: "Trailhead", name: (tp && tp.name) || (route.approachLogistics && route.approachLogistics.trailhead) || "Trailhead" }, d: 0 }; }
  if (!th) return { reason: "no trailhead waypoint" };
  /* A traverse tops out more than once: its way up runs over every stated summit to the LAST one (noPartial is the
     one-way case), and the summits before it are leg ends like a camp or a col. An out and back ends at the first. */
  let sum = placed.filter(p => isSummit(p.w) && p.d > th.d).sort((a, b) => (noPartial ? b.d - a.d : a.d - b.d))[0];
  /* THE SUMMIT IS THE END OF THE ROUTE'S OWN TRAILHEAD-TO-SUMMIT LEG. A summit pin with no distance of its
     own sits at the route's one-way distance (the figure GETTING THERE prints), so the waypoints between
     with stated distances still split the way up. Not a new number: it is the route's own, and only used
     when it lies beyond every stated distance on the way (2026-11-26: 240 mountain routes lacked just this). */
  if (!sum && legKm != null && legKm > 0) {
    const atMi = legKm / KM_PER_MI;
    const top = wps.find(w => isSummit(w) && wpDistMi(w) == null);
    const beyond = placed.filter(p => !isTrailhead(p.w) && !isSummit(p.w)).every(p => p.d < atMi || p.d > atMi * 1.5);
    if (top && atMi > th.d && beyond) sum = { w: top, d: atMi };
  }
  /* THE LEGS AS FAR AS THE PUBLISHED DISTANCES GO (2026-12-02). A technical route's sources state the walk to
     the lake, the saddle or the base of the climb, and almost never a distance to the summit (Exum Ridge: the
     Lower Saddle at 7 mi; Petit Grepon: Sky Pond). With no summit distance and NO one-way figure of the route's
     own to disagree with, the legs run trailhead to the farthest waypoint that states one, and say so
     (`partial`). With a one-way figure stored, the summit sits at it (above) or the records disagree: no legs. */
  let partial = false;
  if (!sum && legKm == null && !noPartial) {
    const far = placed.filter(p => !isTrailhead(p.w) && p.d > th.d).sort((a, b) => b.d - a.d)[0];
    if (far) { sum = far; partial = true; }
  }
  if (!sum) return { reason: "no summit waypoint with a distance from the trailhead" };
  const mids = placed.filter(p => !isTrailhead(p.w) && (noPartial || !isSummit(p.w)) && p.w !== sum.w && p.d > th.d && p.d < sum.d).sort((a, b) => a.d - b.d);
  const bounds = [th];
  // Two waypoints at one stated distance are one place: the first keeps the leg.
  mids.forEach(p => { if (p.d > bounds[bounds.length - 1].d) bounds.push(p); });
  bounds.push(sum);
  // Waypoints with no stated distance have no leg of their own; the card says how many.
  const unplaced = wps.filter(w => wpDistMi(w) == null && !isSummit(w)).length;
  // (pins past the summit's distance are the way down or a side trip: they are not on the way up, so they are not counted)
  const raw = [];
  for (let i = 0; i < bounds.length - 1; i++) raw.push({ from: bounds[i].w, to: bounds[i + 1].w, distM: (bounds[i + 1].d - bounds[i].d) * (KM_PER_MI*1000), climbFt: null });
  let climbBy = null;
  if (bounds.every(p => heightOf(p.w) != null)) {
    climbBy = "pins";
    for (let i = 0; i < raw.length; i++) raw[i].climbFt = Math.max(0, heightOf(bounds[i + 1].w) - heightOf(bounds[i].w));
  }
  return { raw, climbBy, unplaced, measuredBy: "distances", partial };
}

/* Rounds a list of numbers to a step so that the rounded list sums to the rounded total: the
   largest-remainder method. Each leg is shown to the same precision as the route's own figure, and
   the legs read as adding up to it. Returns the rounded values in the same order. `total` (in steps) replaces the
   rounded sum when the values must add up to a figure that was rounded elsewhere (upLegHrs). */
export function apportion(values, step, total) {
  const raw = values.map(v => v / step);
  const target = total != null ? total : Math.round(raw.reduce((a, b) => a + b, 0));
  const fl = raw.map(Math.floor);
  const rem = target - fl.reduce((a, b) => a + b, 0);
  raw.map((r, i) => ({ i, f: r - fl[i] })).sort((a, b) => b.f - a.f).slice(0, Math.max(0, rem)).forEach(x => { fl[x.i] += 1; });
  return fl.map(n => n * step);
}
/* The hours of the legs up AS PRINTED, to a tenth. TRIP PROFILE, the route sheet and the camp cards all read this one
   list, so a camp's walk in is the sum of the rows above it. The legs to a camp a published approach ends at add up to
   that approach AS FULL TRIP TIME PRINTS IT (toFixed), and the rest to what is left of the whole way up: rounding the sum
   of the shares instead read 8.2 beside 8.3 on Liberty Ridge (8.25 hr over four legs). */
export function upLegHrs(tp) {
  const h = tp.legs.up.map(l => l.timeH || 0), n = tp.campLegs;
  if (!n) return apportion(h, 0.1);
  const steps = v => Math.round(Number(v.toFixed(1)) * 10);
  const toCamp = steps(tp.campH);
  return apportion(h.slice(0, n), 0.1, toCamp).concat(apportion(h.slice(n), 0.1, steps(tp.totals.up.timeH) - toCamp));
}
