// "Is anything burning near this climb?" — the per-route half of the Fire map.
//
// Sits on a route's Safety tab under the forecast, above the hazards and the float plan —
// a fire that can close an approach road is a hazard, not a description of the climb. (On a
// route with no Safety tab, which is content-gated, RouteDetail keeps it on Overview instead
// rather than dropping it.) The map answers "is the range on fire"; this answers it for one
// objective, which is the question you have once you have picked a line and are deciding
// whether to drive.
//
// Three honesty rules, all of them the difference between useful and dangerous:
//
//   1. **No coordinate means no claim.** A route's position comes from its area
//      (`MOUNTAINS` for the seed catalog, `_dbArea` for the DB one), and `_dbArea` is
//      backfilled asynchronously after openRoute. Until it lands there is no point to
//      measure from, so this renders NOTHING — never "no fires near here", which
//      would be a statement about a place we cannot locate.
//   2. **The distance is to the point of origin, not the near edge.** WFIGS incident
//      geometry is where the fire started. A 138,000-acre fire is ~24km across, so
//      "42 mi" can mean fire ground at 25. The panel says so in words and sends you
//      to the map, which draws real perimeters.
//   3. **A failed fetch is an error, not silence.** Same rule as the map: on a hazard
//      surface, "nothing found" and "we could not look" must never render alike.
//
// WHICH fires it lists, and when it turns red, is one rule in lib/fire.js (`fireMatters`,
// `fireIsClose`, owner note 2026-11-26): contained fires are left out, a fire counts out to
// 5 miles of its likely edge when small and up to 35 when it is among the largest, and it
// is red when an uncontained fire's edge is within 10 miles.
//
// FIRE WEATHER (2026-12-02): a Red Flag Warning or Fire Weather Watch whose zone holds the
// climb's point opens the panel too, red for a warning in effect now, amber otherwise, with
// the product's own text a tap away (FireAlertSheet). Smoke at the climb is NOT here: the
// Conditions tab reads it at this point already (air quality / the smoke flag).
import { knotHead } from "./accents.js";
import { useState } from "react";
import { useFiresNear, useFireWeatherAt, topFireZone, zoneInEffect, fmtEnds, fmtStarts, NEAR_ROUTE_KM, fireMatters, fireIsClose, fireIsCurrent, fireColor, fmtAcres, fmtContained, fmtDiscovered } from "./fire";
import FireAlertSheet from "./FireAlertSheet";
import { TILE_CREDIT } from "./mapKit";
import Chevron from "../src/components/Chevron.tsx";
import { TEXT_TAP } from "./buttonStyles.js";


export default function FireNearRoute({ coord, C, ActionIcon, uDistMi = mi => Math.round(mi) + " mi", onOpenFireMap, locale = undefined }) {
  const q = useFiresNear(coord, NEAR_ROUTE_KM);
  // Fire WEATHER over the climb itself (owner, 2026-12-02 fire-map grilling): a Red Flag
  // Warning or Fire Weather Watch whose zone contains this point. It had reached only the
  // Fire map's banner, so a climber who never opened the map was never told the climb sat
  // under one. Same three honesty rules as the fires below.
  const wq = useFireWeatherAt(coord);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(null);

  // Rule 1. No point to measure from → no section at all. An absent section makes no
  // claim; an empty state would.
  if (!coord || !Number.isFinite(coord.lat) || !Number.isFinite(coord.lng)) return null;

  // Only the fires close enough to matter, by size and containment (the rule and its evidence
  // are in lib/fire.js, at FIRE_REACH_MI), and only those still burning (fireIsCurrent: the federal
  // feed keeps last summer's fires all winter). The Fire map draws the farther ones.
  const fires = ((q.data && q.data.fires) || []).filter(fireMatters).filter(f => fireIsCurrent(f));
  // The headline product, by the Fire map's own ranking (in effect now, then a Warning, then
  // soonest to end), so the panel and the map's banner can never name different products.
  const wx = topFireZone((wq.data && wq.data.zones) || []);
  const wxLive = wx ? zoneInEffect(wx) : false;
  const wxWhen = wx ? (wxLive ? fmtEnds(wx.ends, locale) : fmtStarts(wx.starts, locale)) : null;
  const wrap = { border: "1px solid " + C.border, background: C.surface, borderRadius: 12, padding: "12px 13px", marginBottom: 12 }; // the route page's ROUTE_GAP
  /* = core's CardHead look (12/800, tracked, a 3px bar), so the first card on Safety reads as one of
     the route page's card titles. The fire-level heading below keeps its tone on text and bar. */
  const hd = { fontSize: 12, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: C.text, marginBottom: 8, ...knotHead(C.brand), lineHeight: 1.1 };

  if (q.isLoading || wq.isLoading) {
    return <div style={wrap}><div role="heading" aria-level={2} style={hd}>Fire &amp; smoke</div><div style={{ fontSize: 12, color: C.textMuted }}>Checking federal fire reports…</div></div>;
  }

  // Rule 3. Each read that failed is NAMED, because the other one may have answered: a
  // fire-weather read that failed beside a fire read that found nothing is not "all clear".
  const failed = [q.error ? "nearby fires" : null, wq.error ? "fire-weather warnings" : null].filter(Boolean);
  const retry = () => { if (q.error) q.refetch(); if (wq.error) wq.refetch(); };
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const notNone = q.error && wq.error ? "not a report that nothing is burning, or that no warning is in effect." : q.error ? "not a report that nothing is burning." : "not a report that no warning is in effect.";
  const failText = (offline ? "You're offline. This check needs a connection — it is " : "The federal service didn't answer. This is ") + notNone;
  const retryBtn = <button onClick={retry} style={{ display: "block", marginTop: 8, padding: "8px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.card, color: C.text, fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>Try again</button>;
  if (failed.length && !fires.length && !wx) {
    return (
      <div style={{ ...wrap, borderColor: C.amber, background: C.amberBg }}>
        <div role="heading" aria-level={2} style={hd}>Fire &amp; smoke</div>
        <div style={{ fontSize: 12, color: C.text, lineHeight: 1.5, display: "flex", gap: 8 }}>
          <ActionIcon name="alert" size={15} color={C.amber} />
          <span>
            <b>Couldn&apos;t check for {failed.join(" or ")}.</b>{" "}
            <span style={{ color: C.textSub }}>{failText}</span>
            {retryBtn}
          </span>
        </div>
      </div>
    );
  }

  const closeUncontained = fires.filter(fireIsClose);
  // Red for an uncontained fire close by, or a Warning in effect over the climb now; amber for
  // anything else listed (a farther fire, a Watch, a Warning issued for later).
  const red = closeUncontained.length > 0 || (!!wx && wxLive && wx.kind === "warning");
  const tone = red ? { c: C.red, bg: C.redBg } : fires.length || wx ? { c: C.amber, bg: C.amberBg } : null;

  // The genuine empty state: both queries succeeded, over a known point, and found nothing.
  //
  // This renders NOTHING rather than an affirmative "no active wildfires within 50 miles".
  // The panel is an alert, not a status line: on the overwhelming majority of routes,
  // on the overwhelming majority of days, nothing is burning nearby, and a section that
  // appears on every route to say so is noise that trains people to scroll past the one
  // time it says something. It fires only when there is a fire near this climb, or fire
  // weather over it.
  //
  // **Absence stays unambiguous, and that is the whole reason the two branches above
  // this one still render.** A silent nothing is only honest while a failed read is
  // loud: q.error paints an amber box saying explicitly that this is not a report that
  // nothing is burning, and q.isLoading paints the checking line. So the panel being
  // absent can only mean the query settled and found none — never "we could not look".
  // Delete either of those branches and this null becomes the exact failure
  // `check:fire` exists to prevent, which is why that guard now asserts this branch
  // returns null AND sits after both of them in source order.
  if (!fires.length && !wx) return null;

  // A DROPDOWN (owner, 2026-10-24): closed, it is one tinted row — the heading, how many fires and
  // how close the nearest is, and any fire weather over the climb — so the forecast above and the
  // hazards below stay in view. The tone still colours the closed row, so an uncontained fire close
  // by, or a Red Flag Warning now, reads red without opening it.
  // The body is HIDDEN, not unmounted, as AccessFold does: its caveats stay in the markup.
  // 24px above and below is the route page's FOLD_GAP: a closed dropdown sits apart from the cards around it.
  const nearest = fires.reduce((m, f) => Math.min(m, f.originMi), Infinity);
  const fireSummary = fires.length ? fires.length + " fire" + (fires.length === 1 ? "" : "s") + " · nearest " + uDistMi(Math.round(nearest * 10) / 10) : null;
  const wxSummary = wx ? wx.label + (wxLive ? "" : " issued for later") + (wxWhen ? " " + wxWhen : "") : null;
  const title = closeUncontained.length ? "Active fire nearby" : fires.length ? "Active fire in the area" : wx.label;
  return (
    <div style={{ ...wrap, borderColor: tone.c, background: tone.bg, margin: "24px 0" }}>
      <div role="heading" aria-level={2} style={{ margin: 0 }}>
        <button onClick={() => setOpen(!open)} aria-expanded={open} style={{minHeight:44, display: "flex", alignItems: "center", gap: 8, width: "100%", padding: 0, background: "transparent", border: "none", cursor: "pointer", textAlign: "left" }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...hd, color: tone.c, ...knotHead(tone.c), marginBottom: 3, display: "flex", alignItems: "center", gap: 8 }}>
              <ActionIcon name={fires.length ? "fire" : "alert"} size={14} color={tone.c} />
              <span>{title}</span>
            </span>
            {fireSummary ? <span style={{ display: "block", fontSize: 12, color: C.textSub }}>{fireSummary}</span> : null}
            {/* The fire-weather line has its own row, as the map's banner does: appended inline it
                wraps at phone width and strands the separator. Under a fire title it names the
                product; alone, the title already does, so it says only when. */}
            {wx ? <span style={{ display: "block", fontSize: 12, color: C.textSub }}>{fires.length ? wxSummary : (wxLive ? "In effect " : "Issued for later, ") + (wxWhen || "")}</span> : null}
            {/* A read that FAILED beside one that found something: said on the CLOSED row too. Left
                only in the folded body, a fire row with no warning line read as "no warning here". */}
            {failed.length ? <span style={{ display: "block", fontSize: 11.5, color: C.amber }}>{"Couldn't check for " + failed.join(" or ")}</span> : null}
          </span>
          <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron open={open} size={15} color={tone.c} /></span>
        </button>
      </div>

      <div hidden={!open} style={{ marginTop: 10 }}>
      {wx ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: fires.length ? 8 : 0, marginBottom: fires.length ? 8 : 0, borderBottom: fires.length ? "1px solid " + C.border : "none" }}>
          <ActionIcon name="alert" size={15} color={wxLive && wx.kind === "warning" ? C.red : C.amber} />
          <span style={{ flex: 1, minWidth: 0, fontSize: 12, lineHeight: 1.5, color: C.text }}>
            <b>{wx.label}</b> over this climb{wxLive ? "" : ", issued for later"}
            {wxWhen ? <span style={{ display: "block", color: C.textSub }}>{wxWhen}</span> : null}
            <span style={{ display: "block", color: C.textMuted, fontSize: 11 }}>{wx.kind === "warning" ? "Weather in which a new fire starts easily and spreads fast." : "Red-flag weather may develop. A warning can follow."}</span>
          </span>
          <button onClick={() => setSheet(wx)} style={{ fontSize: 12, fontWeight: 700, color: C.blue, background: "none", border: "none", padding: "8px 4px", cursor: "pointer", flexShrink: 0, ...TEXT_TAP }}>Full text →</button>
        </div>
      ) : null}

      {fires.length ? (
      <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {fires.slice(0, 4).map(f => (
          <div key={f.id} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: fireColor(f, C), flexShrink: 0, marginTop: 4 }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: C.text }}>{f.name}</span>
              <span style={{ display: "block", fontSize: 11.5, color: C.textSub, lineHeight: 1.5 }}>
                {[fmtAcres(f.acres), fmtContained(f.contained), fmtDiscovered(f.discovered)].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span style={{ fontSize: 11.5, color: C.textMuted, flexShrink: 0 }}>{uDistMi(Math.round(f.originMi * 10) / 10)}</span>
          </div>
        ))}
        {fires.length > 4 ? (
          <div style={{ fontSize: 11.5, color: C.textMuted }}>and {fires.length - 4} more nearby</div>
        ) : null}
      </div>

      {/* Rule 2, stated where the numbers are, not buried in a footnote. */}
      <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.55, marginTop: 9, borderTop: "1px solid " + C.border, paddingTop: 8 }}>
        Distances are to each fire&apos;s <b>reported point of origin</b>. A large fire&apos;s edge can be
        far closer than that — open the map to see mapped perimeters.
        Listed here: fires still burning whose edge is likely within {uDistMi(5)} for a new or small
        fire, up to {uDistMi(35)} for the largest. The map shows fires farther out.
      </div>
      </>
      ) : null}

      {/* A read that failed while the other found something: the found half shows, and the
          failed half still says it could not look (rule 3). */}
      {failed.length ? (
        <div style={{ fontSize: 11.5, color: C.text, lineHeight: 1.5, marginTop: 9, display: "flex", gap: 8 }}>
          <ActionIcon name="alert" size={14} color={C.amber} />
          <span><b>Couldn&apos;t check for {failed.join(" or ")}.</b> <span style={{ color: C.textSub }}>{failText}</span>{retryBtn}</span>
        </div>
      ) : null}

      <Foot C={C} coord={coord} ActionIcon={ActionIcon} onOpenFireMap={onOpenFireMap} />
      </div>
      {sheet ? <FireAlertSheet zone={sheet} onClose={() => setSheet(null)} C={C} locale={locale} /> : null}
    </div>
  );
}

// The closure caveat again, deliberately. It is the single most consequential thing
// this data cannot tell a climber, and someone reading a route page may never open the
// map where the longer version lives.
function Foot({ C, coord, ActionIcon, onOpenFireMap }) {
  return (
    <>
      {onOpenFireMap ? <MapCard C={C} coord={coord} ActionIcon={ActionIcon} onOpen={onOpenFireMap} /> : null}
      <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.55, marginTop: 8 }}>
        This does not show closures or fire restrictions — there is no national feed for them, and a
        fire far from a route can still close its access road.
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
        <a href="https://www.fs.usda.gov/alerts" target="_blank" rel="noopener noreferrer" style={{ color: C.blue, textDecoration: "none", fontSize: 11.5, fontWeight: 700, ...TEXT_TAP }}>Forest Service alerts →</a>
      </div>
    </>
  );
}

// The way into the full Fire map. It was an 11.5px "Open fire map →" text link beside the
// Forest Service link, and it did not read as a map at all. Now it is a card that SHOWS
// one: the topo tiles around this climb with a pin on it, over a full-width label.
//
// A 3x3 block of zoom-11 OpenTopoMap tiles (the Fire map's own default base layer), offset
// so the climb's point sits at the card's centre at any width up to the app's 520px column.
// It is a picture of the terrain only — no fire is drawn on it, because a preview that
// plotted some fires would invite reading the ones it did not draw as absent. If the tiles
// fail, the card is still a labelled button on a plain background.
const PREVIEW_Z = 11, PREVIEW_H = 96;
function tilePoint(lat, lng, z) {
  const n = Math.pow(2, z), r = lat * Math.PI / 180;
  return { x: (lng + 180) / 360 * n, y: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n };
}
function MapCard({ C, coord, ActionIcon, onOpen }) {
  const p = tilePoint(coord.lat, coord.lng, PREVIEW_Z);
  const tx = Math.floor(p.x), ty = Math.floor(p.y);
  // The point's pixel position inside the 768px block; the block is shifted so that
  // pixel lands on the card's centre.
  const ox = (p.x - tx) * 256 + 256, oy = (p.y - ty) * 256 + 256;
  const tiles = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push([dx, dy]);
  return (
    <button onClick={onOpen} aria-label="Open fire map — fire perimeters and red-flag warnings around this climb"
      style={{ display: "block", width: "100%", marginTop: 10, padding: 0, borderRadius: 12, overflow: "hidden", border: "1px solid " + C.blueDim, background: C.card, cursor: "pointer", textAlign: "left" }}>
      <span aria-hidden="true" style={{ display: "block", position: "relative", height: PREVIEW_H, overflow: "hidden", background: C.surface }}>
        <span style={{ position: "absolute", left: "50%", top: PREVIEW_H / 2, width: 768, height: 768, marginLeft: -ox, marginTop: -oy }}>
          {tiles.map(([dx, dy]) => (
            <img key={dx + "," + dy} alt="" loading="lazy" draggable={false}
              src={"https://a.tile.opentopomap.org/" + PREVIEW_Z + "/" + (tx + dx) + "/" + (ty + dy) + ".png"}
              onError={e => { e.currentTarget.style.visibility = "hidden"; }}
              style={{ position: "absolute", left: (dx + 1) * 256, top: (dy + 1) * 256, width: 256, height: 256, display: "block" }} />
          ))}
        </span>
        <span style={{ position: "absolute", left: "50%", top: PREVIEW_H / 2, width: 14, height: 14, marginLeft: -7, marginTop: -7, borderRadius: "50%", background: C.blue, border: "3px solid #ffffff", boxSizing: "border-box", boxShadow: "0 1px 4px rgba(0,0,0,0.5)" }} />
        {/* OpenTopoMap tiles: CC-BY-SA, so the licence credit rides on the picture. Plain text — the card is one button and cannot hold a link. */}
        <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, fontSize: 9, lineHeight: 1.35, padding: "1px 4px", background: "rgba(0,0,0,0.55)", color: "#d6d6d6", textAlign: "right" }}>{TILE_CREDIT.topo.text}</span>
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 12px", borderTop: "1px solid " + C.border }}>
        <ActionIcon name="map" size={18} color={C.blue} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: C.blue }}>Open fire map</span>
          <span style={{ display: "block", fontSize: 11.5, color: C.textSub, lineHeight: 1.4 }}>Fire perimeters and red-flag warnings around this climb</span>
        </span>
        <span aria-hidden="true" style={{display:"flex",flexShrink:0}}><Chevron size={16} color={C.textMuted}/></span>
      </span>
    </button>
  );
}
