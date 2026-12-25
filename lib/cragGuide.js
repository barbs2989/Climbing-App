import { FT_PER_M } from "./unitFactors.js";
import { uElev, escHtml } from "../ClimbMatchCore.jsx";
import { displayGrade } from "./grade.js";
import { monthsLabel } from "./areaFields.js";
import { para } from "./sheetProse.js";

/* THE PRINTABLE CRAG GUIDE (theCrag audit item 3, owner-approved 2026-12-02): a crag or wall on paper, for a
   day with no signal, built for printSheet() the way routeSheetHtml builds one climb. Pure: it takes what
   fetchCragGuide read and returns HTML, every stored string escaped. It prints ONLY what the catalog stores (a
   fact with no value is left out, never filled with a placeholder, and a column no climb here fills is dropped),
   names no source, and every length goes through uElev, so it reads in the climber's own units.
   Order: the crag's facts and About, its approach and parking, BEST AT EACH GRADE, then every area that holds
   climbs, the crag first and then its walls depth-first A to Z (the area page's default child order), each
   wall's climbs left to right as on the rock (sort_order; a climb with no position last, by name, as the area
   page's list does). */

/** A climb's quality, best first, the way the area page ranks its classics. */
export function guideQuality(r) { return Number(r.classic_score ?? r.guide_stars ?? r.stars ?? 0); }
/** Worth naming as the best at its grade: the curated flag, a 3+ star guidebook climb, or 3.5+ from our climbers. */
export function guideWorthy(r) { return !!r.classic || (r.guide_stars != null && r.guide_stars >= 3) || (r.stars != null && r.stars >= 3.5); }
/** The band a grade is grouped under for BEST AT EACH GRADE: "5.10a" and "5.10d" are one band, "V4" its own. */
export function gradeBand(g) {
  const s = String(g || "").trim();
  let m = /^5\.(\d+)/.exec(s); if (m) return "5." + m[1];
  m = /^V(\d+)/i.exec(s); if (m) return "V" + m[1];
  m = /^(WI|AI|M|A|C)(\d+)/i.exec(s); if (m) return m[1].toUpperCase() + m[2];
  return null;
}
const numOf = (r) => Number(r.rock_grade_num ?? r.grade_num ?? r.ice_grade_num ?? r.mixed_grade_num ?? r.aid_grade_num ?? 0);
/* ── TOPOS ── A line is stored as points in PERCENT of its photo (TopoDrawer), so a 0-100 SVG laid over the image draws
   it at any print size. The image sits in a shrink-wrapped box, so a portrait photo capped at 560px keeps its overlay on it. Numbers are the climb's row number in its section, so the photo and the table read together. */
const pct = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null; };
const ptsOf = (a) => (Array.isArray(a) ? a.map((p) => (p && pct(p.x) != null && pct(p.y) != null ? { x: pct(p.x), y: pct(p.y) } : null)).filter(Boolean) : []);
/** Each topo placed in the section that holds most of its drawn climbs, with the lines for that section's climbs, numbered.
    A photo spanning two walls prints under the one with more of its climbs; the other wall's lines are left off it. */
export function topoPlacements(sections, topos) {
  const at = new Map();
  sections.forEach((s, si) => s.routes.forEach((r, i) => at.set(String(r.id), { si, n: i + 1 })));
  const out = new Map();
  (topos || []).forEach((t) => {
    if (!t || typeof t.url !== "string" || !/^https:\/\//.test(t.url)) return;
    // A climb's NEWEST visible line on this photo, as the app's own topo draws it: a redrawn line leaves the old row
    // behind, and both printed would put the climb's number on the photo twice.
    const newest = new Map();
    (t.lines || []).forEach((l) => { const k = String(l.route_id), cur = newest.get(k); if (ptsOf(l.points).length >= 2 && (!cur || String(l.created_at || "") > String(cur.created_at || ""))) newest.set(k, l); });
    const hits = [...newest.values()].map((l) => ({ l, a: at.get(String(l.route_id)) })).filter((x) => x.a);
    if (!hits.length) return;
    const tally = new Map();
    hits.forEach((x) => tally.set(x.a.si, (tally.get(x.a.si) || 0) + 1));
    const si = [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const lines = hits.filter((x) => x.a.si === si).map((x) => ({ n: x.a.n, points: ptsOf(x.l.points), variants: (Array.isArray(x.l.variants) ? x.l.variants : []).map(ptsOf).filter((v) => v.length >= 2) })).sort((a, b) => a.n - b.n);
    if (!out.has(si)) out.set(si, []);
    out.get(si).push({ topo: t, lines });
  });
  return out;
}
const PRINT_EXACT = "-webkit-print-color-adjust:exact;print-color-adjust:exact;";
/** One topo photo with its lines. A line with no `n` wears no number (the route sheet draws one climb); `pins` are markers {x, y, text}. */
export function topoFigure(p) {
  const pl = (pts, dash) => {
    const d = pts.map((q) => q.x + "," + q.y).join(" ");
    return "<polyline points=\"" + d + "\" fill=\"none\" stroke=\"#fff\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" vector-effect=\"non-scaling-stroke\"/>"
      + "<polyline points=\"" + d + "\" fill=\"none\" stroke=\"#d40000\" stroke-width=\"2.5\"" + (dash ? " stroke-dasharray=\"6 4\"" : "") + " stroke-linejoin=\"round\" stroke-linecap=\"round\" vector-effect=\"non-scaling-stroke\"/>";
  };
  const svg = "<svg viewBox=\"0 0 100 100\" preserveAspectRatio=\"none\" aria-hidden=\"true\" style=\"position:absolute;left:0;top:0;width:100%;height:100%;" + PRINT_EXACT + "\">"
    + p.lines.map((l) => l.variants.map((v) => pl(v, true)).join("") + pl(l.points, false)).join("") + "</svg>";
  const labels = p.lines.filter((l) => l.n != null).map((l) => { const b = l.points.reduce((a, q) => (q.y > a.y ? q : a), l.points[0]);
    return "<span style=\"position:absolute;left:" + b.x + "%;top:" + b.y + "%;transform:translate(-50%,-50%);min-width:18px;height:18px;padding:0 3px;box-sizing:border-box;border-radius:9px;background:#111;color:#fff;border:1.5px solid #fff;font:bold 11px/15px sans-serif;text-align:center;" + PRINT_EXACT + "\">" + l.n + "</span>"; }).join("")
    + (p.pins || []).map((q) => (q.text != null && pct(q.x) != null && pct(q.y) != null ? "<span style=\"position:absolute;left:" + pct(q.x) + "%;top:" + pct(q.y) + "%;transform:translate(-50%,-50%);min-width:16px;height:16px;padding:0 3px;box-sizing:border-box;border-radius:8px;background:#fff;color:#111;border:1.5px solid #111;font:bold 10px/13px sans-serif;text-align:center;" + PRINT_EXACT + "\">" + escHtml(String(q.text)) + "</span>" : "")).join("");
  const alt = p.topo.alt || ("Topo with climbs " + p.lines.map((l) => l.n).join(", ") + " drawn");
  return "<figure style=\"margin:10px 0 12px;text-align:center;break-inside:avoid;page-break-inside:avoid\"><div style=\"position:relative;display:inline-block;max-width:100%;line-height:0\"><img src=\"" + escHtml(p.topo.url) + "\" alt=\"" + escHtml(alt) + "\" style=\"display:block;max-width:100%;max-height:560px;width:auto;height:auto\">" + svg + labels + "</div>"
    + (p.topo.caption ? "<figcaption class=\"sub\" style=\"text-align:left\">" + escHtml(p.topo.caption) + "</figcaption>" : "") + "</figure>";
}
/** Left to right on the wall; a climb with no position last, by name. */
export function wallOrder(a, b) {
  const x = a.sort_order, y = b.sort_order;
  if (x != null && y != null && x !== y) return x - y;
  if (x != null && y == null) return -1;
  if (x == null && y != null) return 1;
  return String(a.name).localeCompare(String(b.name));
}
/** The areas that hold climbs, root first, then each level's children A to Z, depth-first; with the path under the root. */
export function guideSections(areas, routes) {
  const kids = new Map();
  areas.forEach((a) => { const k = String(a.parent_id); if (!kids.has(k)) kids.set(k, []); kids.get(k).push(a); });
  kids.forEach((l) => l.sort((a, b) => String(a.name).localeCompare(String(b.name))));
  const byArea = new Map();
  routes.forEach((r) => { const k = String(r.area_id); if (!byArea.has(k)) byArea.set(k, []); byArea.get(k).push(r); });
  const out = [];
  const walk = (a, trail) => {
    const rs = (byArea.get(String(a.id)) || []).slice().sort(wallOrder);
    if (rs.length) out.push({ area: a, path: trail, routes: rs });
    (kids.get(String(a.id)) || []).forEach((c) => walk(c, trail.concat(c.name)));
  };
  if (areas.length) walk(areas[0], []);
  return out;
}
/* The scale a band belongs to, in print order: routes (5.x), then boulders (V), ice, mixed, aid. Bands were sorted by
   grade_num alone, which on a crag with both ran V0, 5.6, V6, 5.7, V7... (live test on Jackson Falls, 2026-12-16). */
const SCALE_ORDER = [/^5\./, /^V/, /^(WI|AI)/, /^M/, /^(A|C)/];
export function bandScale(band) { const i = SCALE_ORDER.findIndex((re) => re.test(band)); return i < 0 ? SCALE_ORDER.length : i; }
const bandNum = (band) => Number((/(\d+)$/.exec(band) || [])[1] || 0);
/** BEST AT EACH GRADE: the best-rated worthy climb in each band; routes first, then boulders, ice, mixed, aid, each easiest first. */
export function bestAtEachGrade(routes) {
  const best = new Map();
  routes.filter(guideWorthy).forEach((r) => {
    const band = gradeBand(displayGrade(r));
    if (!band) return;
    const cur = best.get(band);
    if (!cur || guideQuality(r) > guideQuality(cur) || (guideQuality(r) === guideQuality(cur) && String(r.name).localeCompare(String(cur.name)) < 0)) best.set(band, r);
  });
  return [...best.entries()].map(([band, r]) => ({ band, r })).sort((a, b) => bandScale(a.band) - bandScale(b.band) || bandNum(a.band) - bandNum(b.band) || numOf(a.r) - numOf(b.r) || a.band.localeCompare(b.band));
}
const starsText = (r) => (r.stars != null && Number(r.stars) > 0 ? Number(r.stars).toFixed(1) + "★" : "");
const lengthText = (r) => (r.length_m != null && Number(r.length_m) > 0 ? uElev(Number(r.length_m) * FT_PER_M) : "");
// A boulder problem has no pitches: the catalog stores 1 on many, which printed "1" in the Pitches column.
const pitchText = (r) => (r.discipline !== "bouldering" && r.pitches != null && Number(r.pitches) > 0 ? String(r.pitches) : "");
const boltText = (r) => (r.bolts != null && Number(r.bolts) > 0 ? String(r.bolts) : "");

/**
 * @param {{ area: any, crumbs?: string[], areas: any[], routes: any[], ticks?: Set<string>|null, ticksFailed?: boolean, cut?: boolean }} g
 */
export function cragGuideHtml(g) {
  const { area, crumbs, areas, routes, ticks, ticksFailed, cut, topos, topoFailed, topoCut } = g;
  const root = areas[0] || area;
  const where = (crumbs || []).filter((n) => n && n !== root.name).join(" › ");
  let h = "<h1>" + escHtml(root.name) + "</h1>" + (where ? "<p class=\"sub\">" + escHtml(where) + "</p>" : "");
  if (cut) h += "<p class=\"note\">This area holds more than one guide can carry, so this one is PARTIAL. Print a crag or wall inside it for a complete one.</p>";
  const park = root.parking_lat != null && root.parking_lng != null ? Number(root.parking_lat).toFixed(5) + ", " + Number(root.parking_lng).toFixed(5) : null;
  const facts = [
    ["Climbs", String(routes.length)],
    ["Season", monthsLabel(root.season_months) || null],
    ["Aspect", root.aspect || null],
    ["Rock", root.rock || null],
    ["Walk in", root.approach_min ? "About " + root.approach_min + " min" : null],
    ["Parking", park ? (root.parking_name ? root.parking_name + " · " : "") + park : null],
  ].filter((f) => f[1] != null && f[1] !== "");
  h += "<table><tbody>" + facts.map((f) => "<tr><th>" + escHtml(f[0]) + "</th><td>" + escHtml(f[1]) + "</td></tr>").join("") + "</tbody></table>";
  if (root.parking_note) h += "<p>" + escHtml(root.parking_note) + "</p>";
  if (root.blurb) h += "<h2>About</h2>" + para(root.blurb);
  if (root.approach) h += "<h2>Approach</h2>" + para(root.approach);
  const best = bestAtEachGrade(routes);
  if (best.length) h += "<h2>Best at each grade</h2><table><tbody>" + best.map((b) => "<tr><th>" + escHtml(b.band) + "</th><td><b>" + escHtml(b.r.name) + "</b> " + escHtml(displayGrade(b.r) || "") + (starsText(b.r) ? " · " + starsText(b.r) : "") + "</td></tr>").join("") + "</tbody></table>";
  const showTicks = !!ticks;
  if (ticksFailed) h += "<p class=\"note\">Your own ticks could not be read, so this guide prints without them.</p>";
  if (topoFailed) h += "<p class=\"note\">The topo photos could not be read, so this guide prints without them.</p>";
  else if (topoCut) h += "<p class=\"note\">This crag has more topo photos than one guide prints; the first " + (topos || []).length + " posted are here, the rest are in ClimbMatch.</p>";
  const cols = [
    ["Length", lengthText], ["Pitches", pitchText], ["Bolts", boltText],
  ].filter((c) => routes.some((r) => c[1](r)));
  const sections = guideSections(areas, routes);
  const placed = topoPlacements(sections, topos);
  sections.forEach((s, si) => {
    const head = s.path.length ? s.path.join(" › ") : root.name;
    h += "<h2>" + escHtml(head) + "</h2>";
    const a = s.area;
    if (s.path.length) {
      const line = [a.aspect ? "Faces " + a.aspect : null, a.approach_min ? "About " + a.approach_min + " min walk" : null].filter(Boolean).join(" · ");
      if (line) h += "<p class=\"sub\">" + escHtml(line) + "</p>";
      if (a.approach) h += para(a.approach);
    }
    (placed.get(si) || []).forEach((p) => { h += topoFigure(p); });
    // A phone shows the page before it prints: the table scrolls sideways there rather than running off the edge.
    h += "<div style=\"overflow-x:auto;-webkit-overflow-scrolling:touch\"><table><thead><tr>" + (showTicks ? "<th>Done</th>" : "") + "<th>#</th><th>Climb</th><th>Grade</th><th>Stars</th>" + cols.map((c) => "<th>" + c[0] + "</th>").join("") + "</tr></thead><tbody>";
    h += s.routes.map((r, i) => {
      const done = showTicks && ticks && ticks.has(String(r.id));
      return "<tr>" + (showTicks ? "<td class=\"box\">" + (done ? "✓" : "<span></span>") + "</td>" : "") + "<td>" + (i + 1) + "</td><td>" + escHtml(r.name) + (r.classic ? " <b>Classic</b>" : "") + "</td><td>" + escHtml(displayGrade(r) || "") + "</td><td>" + escHtml(starsText(r)) + "</td>" + cols.map((c) => "<td>" + escHtml(c[1](r)) + "</td>").join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
  });
  if (!sections.length) h += "<p>No climbs are listed here yet.</p>";
  h += "<p class=\"note\">Access, conditions and the rock itself change. Check recent reports in ClimbMatch before you go.</p>";
  return h;
}
