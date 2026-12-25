// Live wildfire + fire-weather data from federal sources: the feed readers and the RULES, with no
// React and no imports, so the app (lib/fire.js re-exports all of it and adds the hooks) and the
// send-push edge function (its fire-scan, the objective fire PUSH) run the SAME code. Moved here from
// lib/fire.js on 2026-12-09; check:fire reads both files as one.
//
// Leaf module: imports nothing from ClimbMatch.jsx / ClimbMatchCore.jsx (same rule
// as lib/db.js and lib/mapKit.jsx), so the map view can be lazy-loaded without
// dragging the app bundle in behind it.
//
// Three sources, all public-domain federal services. All three were probed from a
// browser origin before this was written: none needs an API key, all three answer
// CORS preflight (NIFC and api.weather.gov send `*`; NOAA mapservices reflects the
// request Origin, which covers localhost and the Pages domain alike), and all three
// support server-side bbox filtering so the client never downloads a national
// dataset to throw most of it away.
//
//   WFIGS  — Wildland Fire Interagency Geospatial Services, hosted by the National
//            Interagency Fire Center. The federal system of record for incident
//            reporting: every wildfire an agency is managing, with acreage and
//            containment, plus mapped perimeters once a fire is big enough to fly.
//   NOAA   — the National Weather Service's watches/warnings/advisories service,
//            filtered to the fire-weather products (Red Flag Warning, Fire Weather
//            Watch). This is the *danger* half: conditions in which a new ignition
//            runs. It is issued as polygons, so it maps directly.
//
// WHAT THIS DATA CANNOT TELL YOU, and why the UI says so out loud: there is no
// national API for land closures or fire restrictions. A closure is a written order
// from whoever manages the land, published per-forest as prose. So this module can
// truthfully say "a 97,000-acre fire is burning 12 miles from that trailhead" and
// can never say "the road is open" — FireMap links out to the managing agency
// instead of implying it knows.

const NIFC = "https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services";
const INCIDENTS = NIFC + "/WFIGS_Incident_Locations_Current/FeatureServer/0/query";
const PERIMETERS = NIFC + "/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query";
const FIRE_WX = "https://mapservices.weather.noaa.gov/eventdriven/rest/services/WWA/watch_warn_adv/MapServer/1/query";

// Per-layer ceiling. WFIGS is national and a zoomed-out viewport can hold every
// fire in the West; a perimeter is a polygon with thousands of vertices, so the
// cap is far lower there than for points. When a query comes back at the cap we
// tell the user (`truncated`) rather than silently drawing a subset — a map that
// quietly drops the fire you were looking for is worse than one that admits it.
const CAP = { incidents: 400, perimeters: 120, wx: 200, heat: 3000 };

// ~100m for perimeters, ~500m for fire-weather zones. Perimeter shape is the
// point of that layer (which drainage is it in, has it crossed the ridge), while a
// weather zone is a coarse administrative boundary nobody reads closely. Full
// vertex resolution on 30 WA perimeters is ~106KB; this trims it without changing
// any decision a climber would make at map zoom.
const OFFSET = { perimeters: 0.001, wx: 0.005 };

function bboxParam(b) { return [b.minLng, b.minLat, b.maxLng, b.maxLat].join(","); }

// An ArcGIS REST error arrives as HTTP 200 with an `error` key in the body, and a
// truncated result arrives as a normal FeatureCollection. Both have to be caught
// here: this app's recurring bug is a failed read rendering as a confident empty
// state, and on a wildfire map that reads as "nothing burning near you".
async function arcgis(url, params, cap) {
  const qs = new URLSearchParams({ f: "geojson", outSR: "4326", inSR: "4326", resultRecordCount: String(cap), ...params });
  const res = await fetch(url + "?" + qs.toString(), { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("HTTP " + res.status + " from " + new URL(url).host);
  const body = await res.json();
  if (body && body.error) throw new Error(body.error.message || "Service error " + body.error.code);
  if (!body || !Array.isArray(body.features)) throw new Error("Unexpected response shape from " + new URL(url).host);
  return { features: body.features, truncated: body.features.length >= cap || !!(body.properties && body.properties.exceededTransferLimit) };
}

// Active wildfire incident points. IncidentTypeCategory 'WF' is a wildfire; the
// same layer also carries 'RX' (prescribed burn), which is deliberately excluded —
// a planned burn is not the hazard this map is about, and showing the two in one
// colour would misrepresent both.
export async function fetchActiveFires(bbox) {
  const r = await arcgis(INCIDENTS, {
    where: "IncidentTypeCategory='WF'",
    outFields: "IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty,POOState,POOProtectingAgency,IncidentShortDescription,ICS209ReportDateTime,IrwinID",
    geometry: bboxParam(bbox), geometryType: "esriGeometryEnvelope", spatialRel: "esriSpatialRelIntersects",
    // `resultRecordCount` WITHOUT an order is a silent lie. The server returns an
    // arbitrary (OBJECTID-order) slice, and the UI says it is showing "the largest"
    // — so the biggest fire in view could be the one dropped. There are more active
    // wildfires nationally than CAP.incidents and the default view is the whole
    // lower 48, so truncation is the normal case, not an edge one. Sorting
    // server-side makes the cap mean what the copy claims.
    orderByFields: "IncidentSize DESC",
  }, CAP.incidents);
  const fires = r.features.map(f => {
    const p = f.properties || {}, c = (f.geometry && f.geometry.coordinates) || [];
    return {
      id: p.IrwinID || p.IncidentName + ":" + c.join(","),
      name: titleish(p.IncidentName),
      acres: numOrNull(p.IncidentSize),
      contained: numOrNull(p.PercentContained),
      discovered: p.FireDiscoveryDateTime || null,
      reported: p.ICS209ReportDateTime || null,
      county: p.POOCounty || null,
      state: (p.POOState || "").replace(/^US-/, "") || null,
      agency: p.POOProtectingAgency || null,
      note: p.IncidentShortDescription || null,
      lat: c[1], lng: c[0],
    };
  }).filter(f => Number.isFinite(f.lat) && Number.isFinite(f.lng));
  // Biggest first: on a map of the Cascades in August, size is the whole story.
  fires.sort((a, b) => (b.acres || 0) - (a.acres || 0));
  return { fires, truncated: r.truncated };
}

// WHICH FIRES A ROUTE'S SAFETY TAB WARNS ABOUT (owner note 2026-11-26: "we may be showing fires
// that are too far away to even be of anything of concern"). It used to be every wildfire whose
// origin lay within 80 km (50 mi), whatever its size or containment. Measured against the live
// feed that day, that list was mostly noise: of 160 current wildfires, 51 were under 10 acres
// (38 under one acre, typically out the same day), 32 had no size at all, and 50 were 100%
// contained, yet a 100%-contained fire 49 miles off still drew an amber "Active fire in the
// area" box on the route.
//
// No competitor publishes a distance rule to copy: Watch Duty alerts by county, Gaia GPS, onX,
// AllTrails and CalTopo draw the fires on a map with no route alert, and NSW's Fires Near Me lets
// the user pick a 5-50 km watch zone. So the rule is built from fire behaviour instead:
//
//   * Distance is to the fire's likely EDGE, not its origin: the origin minus the radius of a
//     circle of the fire's acreage (a 10,000-acre fire is ~2.2 mi in radius, 100,000 is ~7).
//     Real perimeters are wind-stretched, so this is the middle case, not a guarantee.
//   * How far out a fire counts grows with its NWCG size class. A new or tiny start (class A/B,
//     under 10 acres, or size not reported yet) matters only if it is next to the climb; a large
//     fire can run 4-5 miles a day for days (Bootleg, 2021), throw spot fires 3-10 miles (Camp
//     2018, Dixie 2021) and close the roads and trails around it.
//   * A 100%-contained fire is left out. It is not an active threat to a party, and a closure it
//     leaves behind is the land manager's to state; the panel's footer already says that.
//   * Red ("Active fire nearby") when an uncontained fire's edge is within 10 miles: about two
//     days of a large fire's run, or one long spotting jump.
//
// [below this many acres, counts within this many miles of the edge]; null acres = the first row.
export const FIRE_REACH_MI = [[10, 5], [100, 10], [1000, 15], [10000, 25], [Infinity, 35]];
export const FIRE_CLOSE_MI = 10;
const M_PER_MI = 1609.344, M2_PER_ACRE = 4046.86;
// Miles from the origin to the edge of a circle of this many acres.
export function fireRadiusMi(acres) { return acres > 0 ? Math.sqrt(acres * M2_PER_ACRE / Math.PI) / M_PER_MI : 0; }
export function fireReachMi(acres) { const a = acres == null ? 0 : acres; return FIRE_REACH_MI.find(r => a < r[0])[1]; }
// Estimated miles from the climb to the fire's edge (never below zero), from its origin distance.
export function fireEdgeMi(f) { return Math.max(0, f.originMi - fireRadiusMi(f.acres)); }
// Does this fire belong in a route's warning at all?
export function fireMatters(f) { return fireLevel(f) !== "contained" && fireEdgeMi(f) <= fireReachMi(f.acres); }
// Does it turn the warning red?
export function fireIsClose(f) { return fireLevel(f) === "active" && fireEdgeMi(f) <= FIRE_CLOSE_MI; }

// The server query's radius. It has to reach the origin of the largest fire whose EDGE is inside
// the widest reach above: 35 mi plus the ~22 mi radius of a million-acre fire is ~92 km.
export const NEAR_ROUTE_KM = 100;

// Fires near a single point, asked of the server rather than by filtering a bbox
// client-side — ArcGIS does the geodesic distance, and the response is a handful of
// rows instead of a region's worth.
//
// WHAT THE DISTANCE IS, precisely, because the panel has to say so: WFIGS incident
// geometry is the **point of origin**, not the nearest edge of the fire. A
// 138,000-acre fire is roughly 24km across, so its origin can sit 60km away while
// its perimeter is 10km from the trailhead. This returns origin distances and the UI
// labels them as such; the fire map is where you look at actual perimeters.
export async function fetchFiresNear(lat, lng, km = NEAR_ROUTE_KM) {
  const r = await arcgis(INCIDENTS, {
    where: "IncidentTypeCategory='WF'",
    outFields: "IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOCounty,POOState,POOProtectingAgency,IncidentShortDescription,ICS209ReportDateTime,IrwinID",
    geometry: lng + "," + lat, geometryType: "esriGeometryPoint",
    distance: String(km), units: "esriSRUnit_Kilometer",
    spatialRel: "esriSpatialRelIntersects",
    orderByFields: "IncidentSize DESC",
  }, 50);
  const fires = r.features.map(f => {
    const p = f.properties || {}, c = (f.geometry && f.geometry.coordinates) || [];
    return {
      id: p.IrwinID || p.IncidentName + ":" + c.join(","),
      name: titleish(p.IncidentName),
      acres: numOrNull(p.IncidentSize),
      contained: numOrNull(p.PercentContained),
      discovered: p.FireDiscoveryDateTime || null,
      reported: p.ICS209ReportDateTime || null,
      county: p.POOCounty || null,
      state: (p.POOState || "").replace(/^US-/, "") || null,
      agency: p.POOProtectingAgency || null,
      note: p.IncidentShortDescription || null,
      lat: c[1], lng: c[0],
    };
  }).filter(f => Number.isFinite(f.lat) && Number.isFinite(f.lng))
    .map(f => ({ ...f, originMi: fireDistMi(lat, lng, f.lat, f.lng) }));
  // Nearest first here, not biggest: on a single objective, proximity is the question.
  fires.sort((a, b) => a.originMi - b.originMi);
  return { fires, truncated: r.truncated, radiusKm: km };
}

// Mapped perimeters. A perimeter exists only once a fire has been flown or walked,
// so a fire can have a point and no polygon — the two layers are complementary,
// not a hierarchy, and FireMap draws both.
export async function fetchFirePerimeters(bbox) {
  const r = await arcgis(PERIMETERS, {
    // Same 'WF' filter as the incident points. This layer carries
    // attr_IncidentTypeCategory too, and without it a prescribed burn's perimeter
    // draws in the same red as a wildfire with no incident point behind it —
    // contradicting the exclusion the points query makes two functions up. Dormant
    // out of burn season, which is exactly why it would have gone unnoticed.
    where: "attr_IncidentTypeCategory='WF'",
    outFields: "attr_IncidentName,attr_IncidentSize,attr_PercentContained,attr_FireDiscoveryDateTime,attr_ICS209ReportDateTime,attr_IrwinID",
    geometry: bboxParam(bbox), geometryType: "esriGeometryEnvelope", spatialRel: "esriSpatialRelIntersects",
    maxAllowableOffset: String(OFFSET.perimeters),
    orderByFields: "attr_IncidentSize DESC", // see fetchActiveFires — a cap without an order picks arbitrarily
  }, CAP.perimeters);
  const perims = r.features.filter(f => f.geometry).map(f => {
    const p = f.properties || {};
    return {
      id: p.attr_IrwinID || p.attr_IncidentName,
      name: titleish(p.attr_IncidentName),
      acres: numOrNull(p.attr_IncidentSize),
      contained: numOrNull(p.attr_PercentContained),
      discovered: p.attr_FireDiscoveryDateTime || null,
      reported: p.attr_ICS209ReportDateTime || null,
      geometry: f.geometry,
    };
  });
  return { perims, truncated: r.truncated };
}

// Fire-weather products only. `phenom='FW'` is the NWS code for fire weather, and
// keying on the code rather than matching the display name means a rename or a new
// fire-weather product (or the Spanish-language duplicates NWS now issues) does not
// silently empty this layer.
export async function fetchFireWeather(bbox) {
  const r = await arcgis(FIRE_WX, {
    where: "phenom='FW'",
    outFields: "prod_type,sig,onset,ends,expiration,issuance,wfo,url,event,phenom",
    geometry: bboxParam(bbox), geometryType: "esriGeometryEnvelope", spatialRel: "esriSpatialRelIntersects",
    maxAllowableOffset: String(OFFSET.wx),
    // Soonest-expiring first. This layer was the one capped query still going out
    // unordered — found by writing check:fire, not by reading the code. Size is
    // meaningless for a weather zone, but "which of these ends first" is exactly what
    // you want to keep when a viewport holds more products than the cap.
    orderByFields: "ends ASC",
  }, CAP.wx);
  const zones = r.features.filter(f => f.geometry).map((f, i) => fireZone(f.properties, i, zonePoint(f.geometry), f.geometry));
  return { zones, truncated: r.truncated };
}

// One fire-weather product as both screens read it. Shared by the map's viewport query
// and the route panel's point query, so the two cannot disagree about what a product is.
function fireZone(props, i, pt, geometry) {
  const p = props || {};
  return {
    id: (p.url || "") + ":" + i,
    // sig 'W' is a Warning (conditions are occurring or imminent), 'A' a Watch
    // (they may develop). A climber changes plans for one and notes the other.
    kind: p.sig === "W" ? "warning" : "watch",
    label: p.prod_type || (p.sig === "W" ? "Red Flag Warning" : "Fire Weather Watch"),
    // `onset` was fetched and then dropped, which meant a product starting tomorrow
    // rendered identically to one in effect now — a future warning presented as
    // current danger, on the screen where that matters most. A meaningful slice of
    // the national FW products at any moment have a future onset, so this was not
    // a corner case.
    starts: p.onset || null,
    ends: p.ends || p.expiration || null,
    office: p.wfo || null,
    url: p.url || null,
    // ONE warning, however often it is updated: the office, phenomenon, significance and VTEC event
    // tracking number stay the same across every update and extension (review 2026-12-09, read off the
    // live layer: `onset` equals `issuance`, the time of the LATEST update, so a date taken from it
    // moved when an update crossed midnight and re-pushed the same warning). No event number: the URL.
    // The YEAR is part of it: VTEC event numbers restart at 0001 every January for each office (review
    // 2026-12-09), so without it next year's warning #0001 was last year's, already dismissed in the bell and
    // already "sent" for the phone. An event number of 0000 is no number. A warning in effect across New
    // Year whose update is issued in January gets a new key once; that is the price of the reset.
    eventKey: p.event && p.wfo && !/^0+$/.test(String(p.event)) ? [p.wfo, p.phenom || "FW", p.sig || "", p.event, String(p.issuance || p.onset || "").slice(0, 4)].join(".") : (p.url || null),
    pt,
    geometry: geometry || null,
  };
}

// The fire-weather products whose zone CONTAINS one point: the route panel's question,
// "is this climb under a Red Flag Warning?". The server does the point-in-polygon test
// (probed 2026-12-02: a point inside a live zone returns it, one outside returns none), so
// no geometry comes back. `pt` is the climb itself, so the panel's weather.gov link opens
// the forecast for the climb rather than for the middle of a forecast zone.
export async function fetchFireWeatherAt(lat, lng) {
  const r = await arcgis(FIRE_WX, {
    where: "phenom='FW'",
    outFields: "prod_type,sig,onset,ends,expiration,issuance,wfo,url,event,phenom",
    geometry: lng + "," + lat, geometryType: "esriGeometryPoint", spatialRel: "esriSpatialRelIntersects",
    returnGeometry: "false",
    orderByFields: "ends ASC",
  }, 20);
  return { zones: r.features.map((f, i) => fireZone(f.properties, i, { lat, lng }, null)), truncated: r.truncated };
}

// Which product is the HEADLINE, for the map's banner and the route panel alike:
//   1. in effect now beats issued for later — a warning that starts at tomorrow's
//      lunchtime is not current danger and must not be headlined as though it were
//   2. a Warning beats a Watch
//   3. soonest to expire, so the headline tracks the nearest deadline
// The end-time fallback is `Infinity`, not 0. Written as `Date.parse(z.ends || 0)`
// it stringified null to "0" and parsed as the year 2000, so a product with no end
// time sorted ahead of every real one and became the headline — the least
// informative zone winning, and then rendering with no "until" line at all.
export function topFireZone(zones, now = Date.now()) {
  const inEffect = (zones || []).filter(z => zoneInEffect(z, now));
  const upcoming = (zones || []).filter(z => !zoneInEffect(z, now));
  const rank = pool => pool.slice().sort((a, b) => (Date.parse(a.ends) || Infinity) - (Date.parse(b.ends) || Infinity))[0];
  const nowW = inEffect.filter(z => z.kind === "warning");
  const laterW = upcoming.filter(z => z.kind === "warning");
  return rank(nowW.length ? nowW : inEffect.length ? inEffect : laterW.length ? laterW : upcoming) || null;
}

// A point to ask weather.gov's own forecast page about — the mean of the zone's outer
// ring. `url` above is api.weather.gov's MACHINE record (raw JSON, and a 404 once the
// product expires or is replaced), so it was never a page to send a climber to: the
// banner's "Full text" link opened exactly that. The text is now read in the app
// (fetchFireAlert), and this point is what the fallback link to a human page uses.
function zonePoint(g) {
  const ring = g && (g.type === "Polygon" ? g.coordinates[0] : g.type === "MultiPolygon" ? g.coordinates[0] && g.coordinates[0][0] : null);
  if (!ring || !ring.length) return null;
  let x = 0, y = 0;
  ring.forEach(c => { x += c[0]; y += c[1]; });
  return { lat: y / ring.length, lng: x / ring.length };
}

// weather.gov's page for a point, which lists every warning and watch in effect there
// with its full text. Stable, human, and never a 404 — unlike the product's own record.
export function nwsPointPage(pt) {
  return pt ? "https://forecast.weather.gov/MapClick.php?lat=" + pt.lat.toFixed(4) + "&lon=" + pt.lng.toFixed(4) : "https://www.weather.gov/fire/";
}

// The product's own words — headline, what is expected, what to do — read from its
// api.weather.gov record (CORS `*`, no key). A 404 is not a failure: NWS drops a record
// once the product expires or is superseded, which is a different thing to tell a
// climber than "the service didn't answer", so it resolves to { gone: true }.
export async function fetchFireAlert(url) {
  const res = await fetch(url, { headers: { Accept: "application/geo+json" } });
  if (res.status === 404 || res.status === 410) return { gone: true };
  if (!res.ok) throw new Error("HTTP " + res.status + " from api.weather.gov");
  const body = await res.json();
  const p = body && body.properties;
  if (!p) throw new Error("Unexpected response shape from api.weather.gov");
  return {
    gone: false,
    headline: p.headline || null,
    description: p.description || null,
    instruction: p.instruction || null,
    areaDesc: p.areaDesc || null,
  };
}

// Satellite heat detections (VIIRS, 375 m pixels), for where a fire is burning NOW.
// An incident point is the reported point of ORIGIN — one dot per fire, wherever it
// started — so on a 100,000-acre fire it can sit many miles from the active edge. The
// owner asked whether the dots could be more precise; this is how Watch Duty and
// CalTopo answer that question: a layer of heat detections from the last 48 hours,
// each one a satellite pixel where something hot was seen. 'low' confidence detections
// are left out (mostly sun glint and hot ground). Only queried zoomed in: a whole-West
// viewport holds thousands of them and reads as noise.
const HOTSPOTS = "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/Satellite_VIIRS_Thermal_Hotspots_and_Fire_Activity/FeatureServer/0/query";
export const HEAT_MIN_ZOOM = 7;
export const HEAT_HOURS = 48;

export async function fetchHeat(bbox) {
  const r = await arcgis(HOTSPOTS, {
    where: "hours_old <= " + HEAT_HOURS + " AND confidence <> 'low'",
    outFields: "hours_old",
    geometry: bboxParam(bbox), geometryType: "esriGeometryEnvelope", spatialRel: "esriSpatialRelIntersects",
    // Newest first, so a capped viewport keeps what is burning now.
    orderByFields: "hours_old ASC",
  }, CAP.heat);
  const heat = r.features.map((f, i) => {
    const c = (f.geometry && f.geometry.coordinates) || [];
    return { id: i + ":" + c.join(","), lat: c[1], lng: c[0], hours: numOrNull((f.properties || {}).hours_old) };
  }).filter(h => Number.isFinite(h.lat) && Number.isFinite(h.lng));
  return { heat, truncated: r.truncated };
}

export function fmtHoursAgo(h) {
  if (h == null) return "time not reported";
  if (h < 1) return "under an hour ago";
  return Math.round(h) + (Math.round(h) === 1 ? " hour ago" : " hours ago");
}

// Is this product in effect right now, as opposed to issued for later? A null onset
// means the service did not say, and the honest reading of "no start time given" on
// an actively-published warning is that it applies now.
export function zoneInEffect(z, now = Date.now()) {
  const t = z && z.starts != null ? Date.parse(z.starts) : NaN;
  return !Number.isFinite(t) || t <= now;
}

function numOrNull(v) { return Number.isFinite(+v) && v !== null && v !== "" ? +v : null; }

// WFIGS incident names are entered by hand at a dispatch centre and arrive in a
// mix of cases in the same response — "Kaiser Canyon" next to "SINLAHEKIN" and
// "NUNAMAKER ROAD". Fold the shouted ones to title case and leave the rest alone,
// so a list of fires does not read as a list of alarms.
function titleish(s) {
  const t = (s || "").trim();
  if (!t) return "Unnamed fire";
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/(^|[\s\-/])([a-z])/g, (m, a, b) => a + b.toUpperCase());
}

// --- alerts for saved objectives ------------------------------------------
// The fire-map grilling's follow-on (2026-12-02; built 2026-12-09): Home's Notifications say
// when one of your OBJECTIVES has fire trouble, so you hear about it without opening the route.
// Push is not built yet; when it is, the same rule feeds it.
//
// WHICH events: only what the route panel paints RED — an uncontained fire whose likely edge
// is within FIRE_CLOSE_MI (`fireIsClose`), or a Red Flag WARNING in effect NOW. A watch, a
// warning issued for later and a farther fire stay on the route page: an alert list that
// fires on every amber day trains people to ignore it.
//
// HOW MANY requests: objectives are grouped by PLACE (the same 0.01° rounding the route
// panel's query keys use, so a route page you open later is already cached, and ten routes
// on one peak cost one pair of requests), capped at FIRE_ALERT_PLACES places.
//
// A FAILED read makes no alert. That is not a claim that nothing is burning: the bell never
// says "no fires near your objectives", and the route's own panel is where a failed read is
// stated (check:fire pins that).
export const FIRE_ALERT_PLACES = 15;
const coordKey = (lat, lng) => Math.round(lat * 100) / 100 + "," + Math.round(lng * 100) / 100;

// objectives: [{ id, name, lat, lng }] in the order the climber saved them.
// ONE ORDER, whatever order the objectives arrive in (review 2026-12-09): the bell's list comes from the database
// unordered and the phone's by date saved, so "the first 15 places" were different sets past 15 and an event could
// reach one and not the other. Places are sorted by key and routes by id before the cap, so the same objectives give
// the same places, the same first route and the same alerts everywhere. A route listed twice is kept once.
export function firePlaces(objectives) {
  const by = new Map();
  for (const o of objectives || []) {
    if (!o || !Number.isFinite(o.lat) || !Number.isFinite(o.lng)) continue;
    const key = coordKey(o.lat, o.lng);
    if (!by.has(key)) by.set(key, { key, lat: o.lat, lng: o.lng, routes: [] });
    const p = by.get(key);
    if (!p.routes.some(r => r.id === o.id)) p.routes.push({ id: o.id, name: o.name });
  }
  const byId = (a, b) => (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0);
  return [...by.values()]
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .slice(0, FIRE_ALERT_PLACES)
    .map(p => {
      // The place's own coordinate is its lowest route id's, so it does not depend on arrival order either.
      const first = (objectives || []).filter(o => o && Number.isFinite(o.lat) && coordKey(o.lat, o.lng) === p.key).sort(byId)[0];
      return { ...p, lat: first.lat, lng: first.lng, routes: p.routes.sort(byId) };
    });
}

// The rule, pure, so check:fire can run it on fixtures. results: [{ place, fires, zones }],
// where a null `fires` / `zones` is a read that has not answered (or failed): no alert from it.
// An ALERT also needs the fire to be CURRENT (2026-12-09, found testing the push against live feeds):
// the federal "current incidents" layer keeps fires that were never closed out, and on that day all
// 109 of its uncontained fires had NO containment figure, 75 of them discovered more than two weeks
// earlier (51 over 60 days: July fires in the Sierra, a 0.3-acre Wisconsin fire from 19 days before).
// A bell row or a phone buzz claims "this is happening now", so it
// waits for a fire that is CURRENT (fireIsCurrent, below).
// And it must be a fire the panel LISTS (fireMatters) as well as paints red (fireIsClose): the panel
// tests red only among listed fires, and the first alert rule skipped that, so on the same live run
// three of five alerts were for LA County fires of unknown size 5.7-9.5 mi off, which the route page
// does not show at all.
//
// THE FIRE MAP AND THE ROUTE PANEL USE IT TOO since 2026-12-25 (owner: "i am seeing it show up even in
// places where it's winter"). On Christmas Day the federal "current" layer held 64 wildfires; the North
// Cascades drew three, all 100% contained and found in July and August. NIFC drops a record after 3, 8 or 14
// days (by size) with no EDIT, and a clerical edit counts, so last summer's fires stay all winter.
// "Reports containment under 100%" was not proof either: Garda Falls (WA) still read 0% at 123 days, its
// last crew report 11 days old, with no satellite heat within 25 km. So the test is now DATED: found in the
// last FIRE_ALERT_FRESH_DAYS, or a crew status report (ICS-209) in the last FIRE_REPORT_DAYS. A fire with
// crews on it files that daily, a monitored one about weekly. A fully contained fire is never current (Watch
// Duty takes a fire off its map at 100% too). NOT a season test: the Marshall Fire (Colorado) was 30 December.
export const FIRE_ALERT_FRESH_DAYS = 14;
export const FIRE_REPORT_DAYS = 7;
export function fireIsCurrent(f, now = Date.now()) {
  if (!f || fireLevel(f) === "contained") return false;
  const within = (v, days) => { const t = v == null ? NaN : typeof v === "number" ? v : Date.parse(v); return Number.isFinite(t) && now - t <= days * 86400000; };
  return within(f.discovered, FIRE_ALERT_FRESH_DAYS) || within(f.reported, FIRE_REPORT_DAYS);
}
// Is this fire close enough to a PLACE to matter to it: the route panel's own rule (fireMatters), measured
// from the place's edge when the place is wide. A mountain range is one point in the catalog, so without
// `spanMi` a fire inside its far end would count as far away.
export function fireNearPlace(f, spanMi = 0) { return fireMatters({ ...f, originMi: Math.max(0, f.originMi - (spanMi || 0)) }); }

// ONE alert per EVENT for a climber, not one per place (review 2026-12-09): a Red Flag Warning over
// twelve saved peaks, or one fire near three, was twelve or three phone pushes and as many bell rows.
// The events are gathered across all of the climber's places: the alert names the NEAREST objective
// (for a fire, the place nearest its origin; its distance is the one the panel paints red) and counts
// every other objective the same event touches. Its id is the event's alone — the fire's incident id,
// the warning's office + VTEC event number — so it is the same in the bell and on the phone, through
// every update, and is sent once.
// A warning whose end has passed is over, even while the layer still carries it.
const zoneLive = (z, now) => zoneInEffect(z, now) && !(z.ends && Date.parse(z.ends) <= now);
export function fireAlertsFor(results, now = Date.now()) {
  const byId = new Map();
  const add = (id, base, r, rank) => {
    const a = byId.get(id);
    if (!a) { byId.set(id, { ...base, id, place: r.place, rank, routes: [...r.place.routes] }); return; }
    for (const rt of r.place.routes) if (!a.routes.some(x => x.id === rt.id)) a.routes.push(rt);
    if (rank < a.rank) { Object.assign(a, base); a.place = r.place; a.rank = rank; }
  };
  for (const r of results || []) {
    for (const f of (r.fires || []).filter(f => fireMatters(f) && fireIsClose(f) && fireIsCurrent(f, now))) add("fire_" + f.id, { kind: "fire", fire: f }, r, f.originMi);
    // EVERY warning in effect is its own event (review 2026-12-09: keeping only the top one per place meant a warning
    // also covering another place never counted this place's objectives).
    for (const z of (r.zones || []).filter(z => z.kind === "warning" && zoneLive(z, now))) add("rfw_" + (z.eventKey || z.url || r.place.key), { kind: "rfw", zone: z }, r, 0);
  }
  // `place.routes` carries EVERY objective the event touches, the nearest place's first, so the
  // words ("X and N more of your objectives") and the link (the first route) read off one list.
  return [...byId.values()].map(({ rank, routes, ...a }) => ({ ...a, place: { ...a.place, routes: [...a.place.routes, ...routes.filter(rt => !a.place.routes.some(x => x.id === rt.id))] } }));
}

// --- smoke ------------------------------------------------------------------
// SMOKE NEAR THE GROUND, forecast hour by hour for the next two days (owner note
// 2026-10-28: "Updated smoke overlay on the map?"). It is the layer Gaia GPS and
// CalTopo carry as "smoke forecast", and the same national model the air-quality
// forecast on a route's Conditions tab reads at one point; here it is painted over
// the whole map, so a climber can see which side of the range the smoke sits on.
// The image service is time-enabled, re-issued twice a day, answers CORS for the
// Pages origin (probed 2026-10-28), and needs no key. Its values are kg/m3 of fine
// smoke averaged over the hour, so the rendering rule scales them to µg/m3 and
// paints them in the EPA's PM2.5 colour bands; under 9 µg/m3 ("Good") it paints
// nothing, so a clear day leaves the map clear. It is a model forecast for the
// region, not a reading at the route, and the legend says so.
const SMOKE = "https://mapservices.weather.noaa.gov/raster/rest/services/air_quality/ndgd_smoke_sfc_1hr_avg_time/ImageServer";
// [lower bound µg/m3, colour, the EPA's word for that band].
export const SMOKE_BANDS = [[9, "#ffff00", "Moderate"], [35.5, "#ff7e00", "Unhealthy for sensitive groups"], [55.5, "#ff0000", "Unhealthy"], [125.5, "#8f3f97", "Very unhealthy"], [225.5, "#7e0023", "Hazardous"]];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const SMOKE_RULE = JSON.stringify({
  rasterFunction: "Colormap",
  rasterFunctionArguments: {
    Colormap: SMOKE_BANDS.map((b, i) => [i + 1].concat(hexRgb(b[1]))),
    Raster: { rasterFunction: "Remap", rasterFunctionArguments: {
      Raster: { rasterFunction: "Arithmetic", rasterFunctionArguments: { Raster: "$$", Raster2: 1e9, Operation: 3 } },
      InputRanges: SMOKE_BANDS.flatMap((b, i) => [b[0], i + 1 < SMOKE_BANDS.length ? SMOKE_BANDS[i + 1][0] : 1e6]),
      OutputValues: SMOKE_BANDS.map((b, i) => i + 1),
      AllowUnmatched: false,
    } },
  },
});
// One hour of the forecast, as a 256px image for a tile's EPSG:3857 box. The pixels
// are ~2.7 km, so a map zoomed past ~9 is upscaling the same picture (maxNativeZoom).
export function smokeTileUrl(b3857, timeMs) {
  const qs = new URLSearchParams({ bbox: b3857.join(","), bboxSR: "3857", imageSR: "3857", size: "256,256", format: "png32", transparent: "true", f: "image", time: String(timeMs), renderingRule: SMOKE_RULE });
  return SMOKE + "/exportImage?" + qs.toString();
}
export const SMOKE_MAX_NATIVE_ZOOM = 9;
// The forecast hours the service holds right now. A layer drawn for an hour it does
// not hold paints nothing, which on this map would read as clean air, so the stepper
// only offers hours inside this window and an error here is an error on screen.
export async function fetchSmokeWindow() {
  const res = await fetch(SMOKE + "?f=json", { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("HTTP " + res.status + " from " + new URL(SMOKE).host);
  const body = await res.json();
  const ext = body && body.timeInfo && body.timeInfo.timeExtent;
  if (!Array.isArray(ext) || !Number.isFinite(ext[0]) || !Number.isFinite(ext[1])) throw new Error("The smoke forecast did not say which hours it holds");
  return { start: ext[0], end: ext[1] };
}
const HOUR = 3600 * 1000;
// The hours a climber can step through: the current hour first (or the window's first
// hour, if the run starts later), then every 3 hours to the end of the window.
export function smokeHours(win, now = Date.now()) {
  if (!win) return [];
  const first = Math.max(win.start, Math.floor(now / HOUR) * HOUR);
  const out = [];
  for (let t = first; t <= win.end; t += 3 * HOUR) out.push(t);
  return out;
}
// "Smoke now" for the current hour, else "Smoke Thu 3:00 PM" in the climber's date setting.
export function fmtSmokeHour(t, locale, now = Date.now()) {
  if (Math.floor(t / HOUR) === Math.floor(now / HOUR)) return "now";
  const d = new Date(t);
  return d.toLocaleDateString(locale, { weekday: "short" }) + " " + d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
}

// --- presentation helpers --------------------------------------------------

// Colour is driven by containment, not size, because that is what changes a plan.
// A 100,000-acre fire at 100% containment is a smoke source you can climb next to;
// a 200-acre fire at 0% has an undefined edge and is the one that closes a road
// overnight. `null` containment means the agency has not reported a figure — it is
// treated as uncontained, since the alternative is flattering a fire we know
// nothing about.
export function fireLevel(f) {
  const c = f && f.contained;
  if (c != null && c >= 100) return "contained";
  if (c != null && c >= 50) return "partial";
  return "active";
}

export function fireColor(f, C) {
  const l = fireLevel(f);
  return l === "contained" ? C.textMuted : l === "partial" ? C.orange : C.red;
}

export function fmtAcres(n) {
  if (n == null) return "size not reported";
  if (n < 10) return (Math.round(n * 10) / 10) + " acres";
  return Math.round(n).toLocaleString() + " acres";
}

export function fmtContained(n) { return n == null ? "containment not reported" : Math.round(n) + "% contained"; }

// Great-circle miles. Duplicated rather than imported from ClimbMatchCore so this
// stays a leaf module (see the header) — it is six lines and one constant.
export function fireDistMi(aLat, aLng, bLat, bLng) {
  const R = 3958.8, tr = x => (x * Math.PI) / 180;
  const dLat = tr(bLat - aLat), dLng = tr(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(tr(aLat)) * Math.cos(tr(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function fmtDiscovered(iso) {
  if (!iso) return null;
  const t = typeof iso === "number" ? iso : Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days < 0) return null;
  if (days === 0) return "started today";
  // "Started", never "burning N days": the feed says when a fire was found, not that it burned every day since.
  return "started " + days + (days === 1 ? " day ago" : " days ago");
}

// How old the crews' last status report is, for a fire old enough that its age says little about today.
export function fmtReported(f, now = Date.now()) {
  if (!f || !f.reported || (f.discovered && now - f.discovered < 2 * 86400000)) return null;
  const days = Math.floor((now - f.reported) / 86400000);
  return !Number.isFinite(days) || days < 0 ? null : days === 0 ? "reported today" : "last report " + days + (days === 1 ? " day ago" : " days ago");
}

// "until 11:00 PM" for a product ending today, "until Sun 6:00 AM" otherwise —
// a Red Flag Warning that expires tonight and one that runs into tomorrow are
// different pieces of news.
export function fmtEnds(iso, locale) { return clockPhrase(iso, locale, "until "); }

// "from Sun 11:00 AM" for a product that has not started yet. The distinction from
// fmtEnds is the whole point: "until 8PM" and "from 11AM tomorrow" are opposite
// instructions and must never be rendered by the same code path.
export function fmtStarts(iso, locale) { return clockPhrase(iso, locale, "from "); }

function clockPhrase(iso, locale, prefix) {
  const t = typeof iso === "number" ? iso : Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const sameDay = d.toDateString() === now.toDateString();
  return prefix + (sameDay ? time : d.toLocaleDateString(locale, { weekday: "short" }) + " " + time);
}
