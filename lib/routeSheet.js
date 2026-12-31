import { FT_PER_M, KM_PER_MI } from "./unitFactors.js";
import { catOf, uDist, uElev, uDistMi, uImp, cumMi, routeAscentFt, gainCoversWholeOuting, wpType, wpPlaced, escHtml, routeLink, shortDate, enrichRoute, emergencyFacts, itinDaysHtml, buildConsensus, isRoadTag, rxOf, CRAG_CATS } from "../ClimbMatchCore.jsx";
import { displayGrade, splitProtection, singleGrade } from "./grade.js";
import { headlineDist } from "./tripLegs.js";
import { gearFact } from "./gearFit.js";
import { gearSafetyFacts, drawsFromBolts, routeRackFor, rackRows, rackItemLine, rackLeftovers, rackForNoRackClass, isNoRackClass, isNoRopeClass, isRackOnlyDisc, DISC_RACK } from "./rack.js";
import { ropeworkFacts } from "./ropework.js";
import { discLabel, climbNoun } from "./discLabels";
import { iceCragShaped } from "./iceKind.js";
import { routeRock } from "./rockType.js";
import { usableFa } from "./fa.js";
import { recShapeOf, OUTING_SHAPE_LABEL } from "./outing.js";
import { breakdownRows } from "./breakdownRows.js";
import { descentBeta } from "./descentBeta.js";
import { rappelsAreNone, rappelNoteText } from "./rappelText.js";
import { rappelHeaderLabel, rappelSingleRopeWarning } from "./rappels.js";
import { uLen } from "./uLen.js";
import { walkInOf, parkingOf } from "./areaInherit.js";
import { accessCheckedLine, lapsedClosureLine } from "./road";
import { roadReportsOf } from "./roadReports.js";
import { overnightPermitOf } from "./overnightPermit.js";
import { campingGate } from "./campingGate.js";
import { campSites, campNightsLabel, campFromTrailhead, campRoleLabel, campDetail, campsMainFirst, campReportsOf } from "./camps.js";
import { knownHazards } from "./hazards.js";
import { flaggedFrom, withoutRoadTags, recentReportCount } from "./climberHazards.js";
import { routeKw } from "./routeKw.js";
import { headerValue } from "./headerValue.js";
import { monthsLabel } from "./areaFields.js";
import { monthRank } from "./seasonWindow.js";
import { splitSkillList } from "./requiredSkills.js";
import { planTimes } from "./planTimes.js";
import { tripLegGeometry } from "./tripLegs.js";
import { tripProfile, apportion, upLegHrs } from "./tripProfile.js";
import { areaWarningLabel } from "./areaWarnings.js";
import { safeHref } from "./safeUrl.js";
import { pinLabel, pinNums } from "./topoMarks.jsx";
import { topoFigure } from "./cragGuide.js";
import { para } from "./sheetProse.js";
import { approachCards, approachHours } from "./approachIndex.js";
import { trailheadInfo } from "../src/components/TrailheadCard.tsx";
import { summitLegs } from "../src/components/SummitLegsCard.tsx";
import { accessRows } from "../src/components/RoutePlanTab.tsx";
import { rackCardLines } from "../src/components/RouteRackBox.tsx";
import { gearEssentials } from "../src/components/RouteGearEssentialsBox.tsx";
import { fieldLabel, fitnessText } from "../src/components/PartnerRequirementsPanel.tsx";

/* THE PRINTABLE ROUTE SHEET: the whole route page on paper, built for printSheet(). It used to carry eight facts,
   the approach, the pitches, the descent, the rack and the pins; the owner asked for ALL the details (note,
   2026-12-24), so every section the Overview, Plan and Safety tabs draw is here, in the order a trip runs: what the
   climb is, getting there, the climb and down, gear, the plan, safety, the pins, then what climbers reported.
   Rules: it prints only what is on file (a section with nothing in it is left out, never filled with a placeholder);
   what a card works out is worked out by the CARD'S OWN function (accessRows, summitLegs, trailheadInfo,
   rackCardLines, gearEssentials, emergencyFacts), so paper and screen cannot disagree; every stored string is escaped;
   every length goes through the climber's units; no source is named, and no climber is: a PDF travels beyond the app,
   so a report prints its date and words, never who wrote it, and only when it is public. A read that failed is SAID, never left to look empty. */

const CSS = "<style>"
  + "@page{margin:13mm 13mm 15mm;@bottom-right{content:counter(page) \" / \" counter(pages);font:10px sans-serif;color:#777}}"
  + ".rs{font-size:13px;line-height:1.45;overflow-wrap:break-word}.rs h1{font-size:26px;line-height:1.2;letter-spacing:-.01em}.rs .sub{margin:0 0 12px}"
  + ".rs h2{font-size:18px;margin:22px 0 8px;padding-bottom:3px;border-bottom:1.5px solid #111;break-after:avoid;page-break-after:avoid}"
  + ".rs h3{font-size:14px;margin:13px 0 3px;color:#111;text-transform:none;letter-spacing:0;break-after:avoid;page-break-after:avoid}.rs h4{font-size:13px;margin:9px 0 1px;break-after:avoid;page-break-after:avoid}"
  + ".rs p{margin:0 0 6px;orphans:3;widows:3}.rs ul,.rs ol{margin:2px 0 7px;padding-left:18px}.rs li{margin:0 0 2px;break-inside:avoid}"
  + ".rs table{margin:0 0 7px}.rs th,.rs td{padding:4px 10px 4px 0;border-bottom:1px solid #e4e4e4}.rs tr,.rs tbody.keep{break-inside:avoid;page-break-inside:avoid}.rs thead{display:table-header-group}"
  + ".rs th{font-size:12px;font-weight:600;text-transform:none;letter-spacing:0;color:#666;line-height:1.55}.rs .kv th{width:140px}.rs .num{white-space:nowrap}.rs thead th{white-space:nowrap}.rs .n{width:30px;font-weight:700;white-space:nowrap}.rs td p{margin:0}.rs tbody.keep tr:first-child:not(:last-child) td{border-bottom:0;padding-bottom:0}"
  + ".rs .facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:9px 16px;margin:0 0 8px;padding:11px 0;border-top:1px solid #ccc;border-bottom:1px solid #ccc}"
  + ".rs .facts div{min-width:0;break-inside:avoid}.rs .facts span{display:block;font-size:11.5px;font-weight:600;color:#666}.rs .facts b{font-size:14px}"
  + ".rs .warn{border:1.5px solid #111;border-radius:6px;padding:8px 12px;margin:10px 0 12px;break-inside:avoid}.rs .warn p:last-child{margin:0}"
  + ".rs .two{columns:2;column-gap:28px}.rs .item{break-inside:avoid;margin:0 0 9px}.rs .muted{color:#555}.rs .crux{font-size:10.5px;font-weight:700;letter-spacing:.04em;border:1px solid #111;border-radius:3px;padding:0 4px;margin-left:6px}"
  + ".rs .day{border:0;padding:0}.rs .day h2{font-size:13px;border:0;margin:8px 0 1px;padding:0}.rs .day .note{color:#111}.rs .sched td:first-child{color:#111;width:120px}.rs .end{margin:14px 0 0;font-size:12px;color:#555;break-before:avoid;page-break-before:avoid}.rs+.foot{display:none}.rs figure{margin:6px 0 8px!important}.rs figure img{max-height:370px!important}"
  + "@media(max-width:480px){.rs .two{columns:1}.rs .kv th{width:104px}.rs .facts{grid-template-columns:repeat(auto-fill,minmax(110px,1fr))}}</style>";

const str = (v) => (v == null || typeof v === "object" ? "" : String(v).trim());
/** A stored fragment starts with a capital on paper ("ice axe and crampons" beside "Helmet" read as two lists). A "5.9" or a "V4" is untouched. */
const cap = (v) => { const t = str(v); return /^[a-z][a-z]/.test(t) ? t.charAt(0).toUpperCase() + t.slice(1) : t; };
/** Sentences joined into one, with exactly one full stop between them. */
const join = (...a) => a.map(str).filter(Boolean).reduce((x, y) => (x ? x.replace(/[.;,\s]+$/, "") + ". " + cap(y) : y), "");
const kv = (rows) => { const on = rows.filter((x) => x && str(x[1])); return on.length ? "<table class=\"kv\"><tbody>" + on.map((x) => "<tr><th scope=\"row\">" + escHtml(x[0]) + "</th><td>" + escHtml(cap(x[1])) + "</td></tr>").join("") + "</tbody></table>" : ""; };
const list = (items, cls) => { const on = (items || []).map(cap).filter(Boolean); return on.length ? "<ul" + (cls && on.length > 5 ? " class=\"" + cls + "\"" : "") + ">" + on.map((x) => "<li>" + escHtml(x) + "</li>").join("") + "</ul>" : ""; };
const sec = (title, html) => (html ? "<h3>" + escHtml(title) + "</h3>" + html : "");
const group = (title, html) => (html ? "<h2>" + escHtml(title) + "</h2>" + html : "");
const link = (url, text) => { const u = safeHref(url); return u && /^https?:/i.test(u) ? "<a href=\"" + escHtml(u) + "\">" + escHtml(text || url) + "</a>" : ""; };
const ll = (lat, lng) => Number(lat).toFixed(5) + ", " + Number(lng).toFixed(5);

/* ---- what the climb is ---- */
function factRows(r) {
  const disc = catOf(r), crag = CRAG_CATS.includes(disc), iceCrag = iceCragShaped(r, disc);
  const grade = displayGrade(r), split = splitProtection(grade), dist = headlineDist(r), gain = routeAscentFt(r);
  // Each scale the route also stores, once, and only when the headline grade does not already say it.
  const other = [["Rock grade", r.rockGrade], ["Ice grade", r.iceGrade], ["Alpine grade", r.alpineGrade], ["Aid grade", r.aidGrade], ["Commitment", r.commitment]]
    .map(([k, v]) => [k, str(v) ? str(singleGrade(v, r)) : ""]).filter(([, v]) => v && !str(grade).includes(v));
  const len = r.routeFt ? uElev(r.routeFt) : null;
  const wholeGain = disc === "hiking" || disc === "mountaineering" || disc === "alpine" || gainCoversWholeOuting(r);
  const high = r.highPointFt || (r.elevPts && r.elevPts.length ? Math.max(...r.elevPts) : 0);
  const bolts = gearSafetyFacts(r).bolts;
  const pm = r.peakMetadata || {}, area = r._dbArea || {}, rock = routeRock(r), gl = str(r.glacierTravel).toLowerCase();
  const days = r.itinerary && Array.isArray(r.itinerary.days) ? r.itinerary.days.length : 0;
  return [
    ["Grade", grade], ...other, ["Discipline", discLabel(disc)],
    [disc === "bouldering" ? "Height" : disc === "aid" ? "Wall height" : disc === "scrambling" ? "Scramble section" : "Climb length", len],
    ["Pitches", r.pitches > 0 && disc !== "scrambling" && disc !== "bouldering" ? r.pitches : null],
    ["Protection", r.protRating || split.prot],
    ["Bolts", crag && disc !== "bouldering" && !(disc === "toprope" && bolts < 3) ? bolts : null],
    ["Landing", gearFact("landing", r.landing)], ["Crash pads", disc === "bouldering" && !(+r.pads > 20) ? r.pads : null], ["Start", r.startType],
    [dist ? dist[0] : "", dist ? uDist(dist[1]) : null],
    [wholeGain ? "Total ascent" : "Approach gain", gain > 0 ? "↑ " + uElev(gain) : null],
    ["Trip shape", OUTING_SHAPE_LABEL[recShapeOf(r)]],
    ["Trip length", days ? (days === 1 ? "1 day" : days + " days") : null],
    [iceCrag ? "Base elevation" : "High point", !crag && high > 0 ? uElev(high) : null],
    ["Prominence", !crag && pm.prominence ? uElev(pm.prominence) : null],
    ["Max slope", r.maxAngle ? r.maxAngle + "°" : null],
    ["Glacier", crag ? null : gl === "yes" ? "Roped glacier travel" : gl === "no" ? "None" : null],
    ["Rock", rock && rock.label], ["Aspect", r.aspect || area.aspect], ["Sun", r.sun],
    ["Face", r.face], ["Where it starts", crag ? r.location : null],
    ["Also called", (Array.isArray(r.altNames || r.alt_names) ? r.altNames || r.alt_names : [r.altNames || r.alt_names]).map(str).filter(Boolean).join(", ")],
    ["Variations", (Array.isArray(r.variations) ? r.variations : []).map((v) => (v && typeof v === "object" ? [v.name, v.grade].filter(Boolean).join(" · ") + (v.note ? ": " + v.note : "") : str(v))).filter(Boolean).join("; ")],
    ...(crag ? [["Rock quality", r.rockQuality], ["When wet", r.wet]] : []),
    ...(Array.isArray(r.extraFacts) ? r.extraFacts : []).filter((x) => x && str(x.label) && str(x.value)).map((x) => [str(x.label), x.value]),
    ["First ascent", pm.firstAscent ? [pm.firstAscent.date, (pm.firstAscent.climbers || []).join(", ")].filter(Boolean).join(", ") : r.fa],
    ["First free ascent", usableFa(r.ffa)], ["First winter ascent", usableFa(r.fwa)],
    ["Range", pm.range], ["County", pm.county],
  ].filter((f) => str(f[0]) && str(f[1]));
}
/* A short fact is a cell of the grid; a sentence is a labelled row under it, never squeezed into a cell. */
function factsHtml(r) {
  const all = factRows(r), short = all.filter((f) => str(f[1]).length <= 22), long = all.filter((f) => str(f[1]).length > 22);
  return (short.length ? "<div class=\"facts\">" + short.map((f) => "<div><span>" + escHtml(f[0]) + "</span><b>" + escHtml(str(f[1])) + "</b></div>").join("") + "</div>" : "") + kv(long);
}
function takesHtml(r) {
  const p = r.partnerRequirements; if (!p || typeof p !== "object") return "";
  const fit = p.fitnessSpec;
  const rows = typeof fit === "string" ? [["Fitness", fitnessText(fit)]] : fit && typeof fit === "object" ? Object.entries(fit).filter(([, v]) => str(v)).map(([k, v]) => [fieldLabel(k), fitnessText(str(v))]) : [];
  return kv([["Experience", p.experienceLevel], ...rows, ["Approach time", p.approachTime]]) + (splitSkillList(p.requiredSkills).length ? "<h4>Skills</h4>" + list(splitSkillList(p.requiredSkills)) : "");
}

/* ---- getting there ---- */
function roadHtml(r, activity) {
  const road = r.road || {}, rep = roadReportsOf(activity).find((x) => x.status);
  return kv([["Road", road.name], ["Driving", road.driveNote], ["Road status", road.status ? join(road.status, road.seasonalGate) : null], ["Seasonal gate", road.status ? null : road.seasonalGate],
    ["Climbers reported", rep ? rep.status + (rep.date ? " (" + shortDate(rep.date) + ")" : "") : null]])
    + (lapsedClosureLine([road.driveNote, road.status, road.seasonalGate]) ? "<p class=\"muted\">" + escHtml(lapsedClosureLine([road.driveNote, road.status, road.seasonalGate])) + "</p>" : "")
    + (accessCheckedLine(r) ? "<p class=\"muted\">" + escHtml(accessCheckedLine(r)) + "</p>" : "");
}
function startHtml(r, crag, area) {
  const t = trailheadInfo(r);
  const dir = t.dir && !t.dup ? (t.dirIsOther ? "These directions describe a different start, " + t.al.trailhead + ": " : "") + t.dir : null;
  const pk = crag ? parkingOf(r) : null;
  const cragPt = crag && area && area.lat != null && area.lng != null ? ll(area.lat, area.lng) : null;
  return kv([["Where", t.name && t.name !== "Trailhead" ? t.name : null], ["Coordinates", t.hasCoord ? ll(t.lat, t.lng) : null],
    ["Directions", dir], ...t.facts, [t.facts.some((f) => f[0] === "Parking") ? "Crag parking" : "Notes", pk && pk.note ? (pk.from ? pk.from + " parking: " : "") + pk.note : null], ["Crag coordinates", cragPt]]);
}
function accessHtml(r) {
  const a = accessRows(r), o = overnightPermitOf(r);
  return kv(a.rows.concat(a.ownPermitUrl && a.ownPermit ? [["Permit details", a.ownPermit]] : []))
    + (a.ownPermitUrl ? "<p>" + (link(a.ownPermitUrl, "Permit page: " + a.ownPermitUrl)) + "</p>" : "")
    + (o ? sec("Overnight permit", kv([["What", o.what], ["Where", o.where]]) + (o.url ? "<p>" + link(o.url) + "</p>" : "")) : "");
}
function approachHtml(r, crag) {
  const w = crag ? walkInOf(r) : null, vars = (Array.isArray(r.approachVariants) ? r.approachVariants : []).filter(Boolean);
  const mins = (m) => (m != null ? " (about " + Math.round(m) + " min)" : "");
  let h = "";
  if (w) h += (w.first ? "<h4>" + escHtml("To " + w.first.name + mins(w.first.approachMin)) + "</h4>" + para(w.first.approach) : "")
    + (w.first || w.from || w.approachMin != null ? "<h4>" + escHtml((w.from ? "To " + w.from : w.first ? "Then to " + (w.wall || "this wall") : "Walk in") + mins(w.approachMin)) + "</h4>" : "") + para(w.approach);
  const { order, prose } = approachCards(r);
  if (r.approach && !order.length) h += para(r.approach);
  // Only the way in picked on the page (owner, 2026-12-25), as the APPROACH section shows it.
  (vars.length > 1 ? order.slice(0, 1) : order).forEach((i) => {
    const v = vars[i], facts = [v.season, v.hours ? approachHours(v.hours) : null, v.distMi != null ? uDistMi(v.distMi) + " one way" : null, v.gainFt != null ? uElev(v.gainFt) + " gain" : null].map(str).filter(Boolean).join(" · ");
    const haz = Array.isArray(v.hazards) ? v.hazards : v.hazards ? [v.hazards] : [];
    h += "<h4>" + escHtml(v.name || "Approach " + (i + 1)) + (v.primary === true && vars.length > 1 ? " <span class=\"muted\">(most used)</span>" : "") + "</h4>"
      + (facts ? "<p class=\"muted\">" + escHtml(facts) + "</p>" : "") + (str(v.whyThisWay) ? "<p>" + escHtml(str(v.whyThisWay)) + "</p>" : "") + (v.notes ? para(v.notes) : "")
      + (r.approach && i === prose ? (v.notes ? "<p><b>Full description</b></p>" : "") + para(r.approach) : "")
      + (str(v.baseFinding) ? "<p><b>Finding the base</b></p>" + para(str(v.baseFinding)) : "") + list(haz);
  });
  return h;
}

/* ---- the climb and the way down ---- */
/* The app draws a line's NEWEST version (a redrawn line leaves the old row behind), so the sheet does too. */
function topoHtml(r, topos) {
  return (topos || []).filter((t) => t && typeof t.url === "string" && /^https:\/\//.test(t.url)).map((t) => {
    const l = (t.lines || []).filter((x) => String(x.route_id) === String(r.id)).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))[0];
    const pins = (l && l.pins) || [], nums = pinNums(pins);
    const key = pins.map((p, i) => (p && p.category !== "grade" ? nums[i] + ". " + pinLabel(p.category) + (p.note ? ": " + p.note : "") : "")).filter(Boolean);
    return topoFigure({ topo: { url: t.url, alt: t.alt || "Topo of " + r.name, caption: t.caption }, lines: l ? [{ n: null, points: l.points || [], variants: (l.variants || []).filter((v) => v && v.length >= 2) }] : [], pins: pins.map((p, i) => ({ x: p.x, y: p.y, text: p.category === "grade" ? p.note : nums[i] })) })
      + (key.length ? "<p class=\"muted\">" + escHtml(key.join(" · ")) + "</p>" : "");
  }).join("");
}
function breakdownHtml(r) {
  if (r.discipline === "bouldering") return "";
  const rows = breakdownRows(r).rows; if (!rows.length) return "";
  return "<table><tbody>" + rows.map((p) => {
    const pitch = p._kind === "pitch", name = pitch ? p._title : p._label;
    const head = [cap(name), p.grade, p.lengthM != null ? uLen(p.lengthM) : "", pitch && Number(p.bolts) > 0 ? p.bolts + (Number(p.bolts) === 1 ? " bolt" : " bolts") : ""].map(str).filter(Boolean).join(" · ");
    const style = pitch && Array.isArray(p.style) ? p.style.map(str).filter(Boolean).join(" · ") : "";
    const extra = [["Belay", p.belay], ["Anchor", p.anchor], ["Gear", p.gear]].filter((x) => str(x[1])).map((x) => "<div><b>" + x[0] + ":</b> " + escHtml(str(x[1])) + "</div>").join("");
    return "<tr><td class=\"n\">" + escHtml(pitch ? "P" + p._badge : String(p._seq)) + "</td><td>" + (head || p.crux ? "<div><b>" + escHtml(head) + "</b>" + (p.crux ? "<span class=\"crux\">CRUX</span>" : "") + "</div>" : "") + (style ? "<div class=\"muted\">" + escHtml(style) + "</div>" : "") + (p._note ? para(p._note) : "") + extra + "</td></tr>";
  }).join("") + "</tbody></table>";
}
function rappelHtml(r) {
  if (rappelsAreNone(r)) return "";
  const raps = Array.isArray(r.rappelDetail) ? r.rappelDetail.filter(Boolean).map((x, i) => ({ ...x, _n: x.n != null ? x.n : i + 1 })).sort((a, b) => a._n - b._n) : [];
  const warn = raps.length ? rappelSingleRopeWarning(r) : null, note = rappelNoteText(r);
  let h = [warn, raps.length ? r.rappelCountNote : null, note].map(str).filter(Boolean).map((x) => "<p>" + escHtml(/^~?\s*\d+(\s*[-–]\s*\d+)?$/.test(x) ? x + (x === "1" ? " rappel" : " rappels") : x) + "</p>").join("");
  if (raps.length && raps.every((x) => x.lengthM == null)) h += "<p class=\"muted\">The length of each rappel is not on file.</p>";
  if (raps.length) h += "<table><tbody>" + raps.map((x) => {
    const haz = (Array.isArray(x.hazards) ? x.hazards : [x.hazards]).map(str).filter(Boolean);
    return "<tr><td class=\"n\">R" + escHtml(String(x._n)) + "</td><td><div><b>" + escHtml([x.lengthM != null ? uLen(x.lengthM) : "", x.lengthM != null ? str(x.anchor) : cap(x.anchor)].filter(Boolean).join(" · ")) + "</b></div>"
      + [["Finding the station", x.station], ["Watch for", haz.join("; ")], ["Pull", x.pull], ["", x.notes]].filter((y) => str(y[1])).map((y) => "<div>" + (y[0] ? "<b>" + y[0] + ":</b> " : "") + escHtml(str(y[1])) + "</div>").join("") + "</td></tr>";
  }).join("") + "</tbody></table>";
  return h;
}

/* ---- gear ---- */
function gearHtml(r) {
  const crag = CRAG_CATS.includes(catOf(r)), noRack = isNoRackClass(r), own = routeRackFor(r), rows = rackRows(r);
  let h = "";
  if (crag) {
    h += sec(catOf(r) === "bouldering" ? "Pads" : "Rack", list(rows.map(rackItemLine).concat(drawsFromBolts(r) || []).concat(rows.length ? (r._rackCounted ? own || [] : []) : own || []), "two"));
  } else {
    const only = isRackOnlyDisc(r), generic = !only && !own && !rows.length;
    const extras = (r.whatToBring || []).concat(rackLeftovers(r)).concat(noRack ? rackForNoRackClass(r) : []);
    if (!noRack) h += sec("Rack", (generic ? "<p class=\"muted\">The usual rack for this kind of climb. Nobody has recorded what this one takes, so treat it as a starting point.</p>" : r.gearConfidence === "inferred" ? "<p class=\"muted\">Worked out from this route’s description, not confirmed by trip reports.</p>" : "")
      + list(rackCardLines(r, own || (rows.length || only ? [] : DISC_RACK[catOf(r)] || []), only).allRack));
    if (only) h += sec("Also bring", list(extras));
    else {
      const g = gearEssentials(r, extras);
      h += sec("Packing list", list(g.items, "two")) + (g.cond ? sec("Only if there is snow", list(g.cond.items) + (g.cond.quote ? "<p class=\"muted\">" + escHtml(cap(g.cond.quote)) + "</p>" : "")) : "");
    }
  }
  // What is already on the climb and how it protects, as GEAR & SAFETY has it on the page (a crag's bolt count is up in the facts).
  const gs = gearSafetyFacts(r);
  h += sec("Already on the climb", kv([["Bolts", crag ? null : gs.bolts], ["Anchor", catOf(r) === "bouldering" ? null : gs.anchor], ["Fixed gear", gs.fixed], ["Protection notes", gs.notes]]));
  if (catOf(r) !== "bouldering" && catOf(r) !== "toprope" && !isNoRopeClass(r)) {
    const f = ropeworkFacts(r);
    h += sec("Ropework", kv([["Rope", [gearFact("ropeType", r.ropeType), f.length].map(str).filter(Boolean).join(" ")], ["Pitches link", f.link], ["Simul-climbing", f.simul], ["Rope notes", r.ropeNote]]));
  }
  return h;
}

/* ---- the plan ---- */
function legsHtml(r, calc) {
  const { shown, note } = summitLegs(r, calc);
  let h = shown.length ? kv(shown.map(([k, v]) => [k.charAt(0) + k.slice(1).toLowerCase(), v.map((s) => ((s[0] === "Time" || s[0] === "Distance" ? s[1] : s[0] + " " + s[1]).replace(/(\d)hr$/, "$1 hr"))).join(" · ")])) + (note ? "<p class=\"muted\">" + escHtml(note.replace(" — the Trip plan below splits it by day", "; see Day by day below")) + "</p>" : "") : "";
  const tp = tripProfile(r, planTimes(r, calc), tripLegGeometry(r), calc);
  if (!tp.legs) return h;
  const imp = uImp(), name = (w) => (w && (w.name || w.type)) || "Waypoint";
  const table = (title, legs, ft, sign, on) => {
    if (!legs || !legs.length) return "";
    // Rounded so the legs add up to their total, the way TRIP PROFILE rounds them.
    const d = apportion(legs.map((l) => (imp ? l.km / KM_PER_MI : l.km)), 0.1), g = on ? apportion(legs.map((l) => (imp ? ft(l) || 0 : (ft(l) || 0) / FT_PER_M)), 1) : null;
    const timed = legs.every((l) => l.timeH != null), t = timed ? (legs === tp.legs.up ? upLegHrs(tp) : apportion(legs.map((l) => l.timeH || 0), 0.1)) : null;
    return "<table><thead><tr><th>" + title + "</th><th>Distance</th>" + (g ? "<th>" + (sign === "↑" ? "Gain" : "Drop") + "</th>" : "") + (t ? "<th>Time</th>" : "") + "</tr></thead><tbody>"
      + legs.map((l, i) => "<tr><td>" + escHtml(name(l.from) + " → " + name(l.to)) + "</td><td class=\"num\">" + d[i].toFixed(1) + (imp ? " mi" : " km") + "</td>" + (g ? "<td class=\"num\">" + sign + " " + Math.round(g[i]).toLocaleString() + (imp ? " ft" : " m") + "</td>" : "") + (t ? "<td class=\"num\">" + t[i].toFixed(1) + " hr</td>" : "") + "</tr>").join("") + "</tbody></table>";
  };
  return h + table("Way up", tp.legs.up, (l) => l.gainFt, "↑", tp.climbBy != null && tp.totals.up.gainFt != null) + (tp.oneWay ? "" : table("Way down", tp.legs.down, (l) => l.dropFt, "↓", tp.climbBy != null && tp.totals.down.dropFt != null));
}
function campHtml(r, activity) {
  if (!campingGate(r)) return "";
  const days = r.itinerary && Array.isArray(r.itinerary.days) ? r.itinerary.days.length : 0;
  // The camp most parties sleep at comes first, as on the Plan tab.
  const sites = campSites(r);
  return campsMainFirst(sites, campReportsOf(sites, activity).by).map((n) => {
    const b = sites[n], i = n;
    const line = [b.elev != null ? uElev(b.elev) : null, b.kind, campRoleLabel(b.role), campNightsLabel(b.nights, days), campFromTrailhead(b)].map(str).filter(Boolean).join(" · ");
    return "<div class=\"item\"><b>" + escHtml(b.name || "Camp " + (i + 1)) + "</b>" + (line ? "<div class=\"muted\">" + escHtml(line) + "</div>" : "") + (str(b.why) ? "<div>" + escHtml(str(b.why)) + "</div>" : "")
      + campDetail(b).map((x) => "<div><b>" + escHtml(x[0]) + ":</b> " + escHtml(str(x[1])) + "</div>").join("") + (str(b.notes) ? "<div>" + escHtml(str(b.notes)) + "</div>" : "") + "</div>";
  }).join("");
}
function seasonHtml(r) {
  const sg = r.seasonalGuidance || {}, a = r._dbArea || {}, cl = r.climate && typeof r.climate === "object" ? r.climate : {}, by = cl.bySeason || {};
  // A climb with no season of its own takes its area's, except ice and mixed: an area's season is its rock's.
  const areaM = !str(r.season) && !/^(ice|mixed)$/.test(r.discipline || "") ? monthsLabel(a.seasonMonths && a.seasonMonths.length ? a.seasonMonths : a.ancestorSeasonMonths) : "";
  const months = Object.entries(sg.monthBreakdown || {}).filter((m) => m[1]).sort((x, y) => monthRank(x[0]) - monthRank(y[0]));
  const win = Array.isArray(r.condWindow) ? r.condWindow.filter(Boolean).join(", ") : r.condWindow;
  return kv([["In season", str(r.season) || (areaM ? areaM + " (the area’s season)" : "")], ["Best window", sg.optimalWindow], ["Conditions window", win],
    ...months.map(([m, i]) => [m, join(cap(i.status), i.reason)]),
    ["Climate", cl.typical], ["Spring", cl.spring || by.spring], ["Summer", cl.summer || by.summer], ["Fall", cl.fall || by.fall], ["Winter", cl.winter || by.winter], ["Forecast zone", headerValue(cl.forecastZone)]]);
}

/* ---- safety ---- */
function safetyHtml(r, e, o) {
  const k = knownHazards(r.hazards, Array.isArray(r.objHaz) ? r.objHaz : r.objHaz ? [r.objHaz] : [], r.watchOut), sh = e.seasonalHazards || {}, wx = sh.weather || {}, avy = sh.avalanche || {};
  const cv = typeof sh.crevasses === "string" ? sh.crevasses : sh.crevasses ? [sh.crevasses.timing, sh.crevasses.location].filter(Boolean).join(" ") : "", na = (s) => /^\s*n\/?a\b/i.test(str(s));
  const danger = Object.entries(avy.byMonth || {}).filter((m) => str(m[1]) && !na(m[1])).sort((x, y) => monthRank(x[0]) - monthRank(y[0]));
  const cm = rxOf(r.id).comms, cov = cm ? [{ none: "No service", spotty: "Spotty signal", good: "Good signal" }[cm.coverage], cm.note].filter(Boolean).join(". ") : r.comms;
  const em = emergencyFacts(e, o.area, { status: o.county ? "ok" : "none", value: o.county || null }), st = em.stored;
  return sec("Known hazards", list(k.hazards.concat(k.watchOut)))
    + sec("Seasonal hazards", kv([["Exposure", sh.exposure], ["Crevasses", na(cv) ? "" : cv], ["Typical weather", wx.typical], ["Storm timing", wx.probability], ["Avalanche danger", danger.map((m) => m[0] + " " + str(m[1]).toLowerCase()).join(", ")], ["Avalanche forecast", na(avy.zone) ? "" : avy.zone]]))
    + sec("Phone and satellite", str(cov) ? "<p>" + escHtml(str(cov)) + "</p>" : "")
    + sec("Emergency and rescue", kv([["Call", em.em[0]], ["Where", em.place], ["Dispatch or ranger", st.sheriffDispatch], ["Ranger station", st.rangerStation], ["Nearest hospital", st.nearestHospital], ["Notes", st.notes],
      ["Non-emergency", em.local && !st.sheriffDispatch ? em.local[0] + ": " + em.local[1] + " (confirm before you rely on it)" : null]]) + "<p class=\"muted\">" + escHtml("In an emergency, " + em.em[1]) + "</p>");
}

/* ---- the pins, and what climbers reported ---- */
function waypointsHtml(r) {
  const w = r.waypoints || []; if (!w.length) return "";
  const dist = w.map((x) => { const m = cumMi(w, x); return m != null && isFinite(m) ? uDistMi(m) : ""; }), anyD = dist.some(Boolean);
  // Each point is its own row group: the figures on one line, its words under them at the full width, never split across pages.
  const cols = anyD ? 4 : 3;
  return "<table><thead><tr><th>Point</th><th>Coordinates</th><th>Height</th>" + (anyD ? "<th>From start</th>" : "") + "</tr></thead>" + w.map((x, i) => {
    const type = wpType(x), label = x.name || x.label || type || "Point";
    const words = (str(x.note) ? "<div>" + escHtml(cap(x.note)) + "</div>" : "") + (str(x.directions) ? "<div><b>Getting here:</b> " + escHtml(str(x.directions)) + "</div>" : "");
    return "<tbody class=\"keep\"><tr><td><b>" + escHtml(label) + "</b>" + (type && !label.toLowerCase().includes(type.toLowerCase()) ? " <span class=\"muted\">" + escHtml(type) + "</span>" : "")
      + "</td><td class=\"num\">" + (wpPlaced(x) ? ll(x.lat, x.lng) : "Not placed") + "</td><td class=\"num\">" + (x.elev != null && x.elev !== "" ? escHtml(uElev(Number(x.elev))) : "") + "</td>" + (anyD ? "<td class=\"num\">" + escHtml(dist[i]) + "</td>" : "") + "</tr>"
      + (words ? "<tr><td colspan=\"" + cols + "\">" + words + "</td></tr>" : "") + "</tbody>";
  }).join("") + "</table>";
}
export const REPORTS_PRINTED = 5;
function reportsHtml(r, activity) {
  const cc = buildConsensus(activity);
  let h = "";
  if (cc) h += kv([["Reports", String(activity.length)], ["Mentioned lately", (cc.recentTags || []).map((t) => t.tag).join(", ")], ["Mentioned most", (cc.topTags || []).map((t) => t.tag).join(", ")]]);
  // Only a PUBLIC report is printed as itself: this page leaves the app, and one kept to friends, a crew or yourself was
  // not shared with whoever is handed the paper. The rest still count above, as their conditions do in the app. A stored
  // report that does not say who may read it is treated as not public.
  const open = (a) => (a._vis || a.visibility || (a._dbId != null ? "" : "public")) === "public";
  const rows = activity.filter((a) => a && !a._anon && open(a) && (str(a.text) || str(a.beta) || str(a.gearBeta) || (a.condTags || []).length)).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  h += rows.slice(0, REPORTS_PRINTED).map((a) => {
    const tags = (a.condTags || []).filter((t) => !isRoadTag(t)).map(str).filter(Boolean).join(", "), why = (a.outcomeReasons || []).map(str).concat(str(a.outcomeNote)).filter(Boolean).join(". ");
    return "<div class=\"item\"><b>" + escHtml([a.date ? shortDate(a.date) : "Undated", a.tickType].filter(Boolean).join(" · ")) + "</b>" + (tags ? "<div class=\"muted\">" + escHtml(tags) + "</div>" : "") + (str(a.text) ? para(str(a.text)) : "")
      + [["How it went", why], ["Beta", a.beta], ["Gear", a.gearBeta]].filter((x) => str(x[1])).map((x) => "<div><b>" + x[0] + ":</b> " + escHtml(str(x[1])) + "</div>").join("") + "</div>";
  }).join("");
  if (rows.length > REPORTS_PRINTED) h += "<p class=\"muted\">The newest " + REPORTS_PRINTED + " of " + rows.length + " reports. The rest are in ClimbMatch.</p>";
  return h;
}

/**
 * @param {any} r the route the page shows, with the climber's agreed edits and picked way in already on it
 * @param {{ place?: string, crumbs?: string[], area?: any, calc?: any, activity?: any[], reportsFailed?: boolean, warnings?: any[], warningsFailed?: boolean, topos?: any[], toposFailed?: boolean, county?: any }} [opts]
 */
export function routeSheetHtml(r, opts) {
  const o = opts || {}, e = enrichRoute(r), noun = climbNoun(r), crag = CRAG_CATS.includes(catOf(r)), acts = o.activity || [], area = o.area || r._dbArea || null;
  const where = (o.crumbs && o.crumbs.length ? o.crumbs : [o.place]).filter(Boolean).join(" › ");
  let h = CSS + "<div class=\"rs\"><h1>" + escHtml(r.name) + "</h1><p class=\"sub\">" + escHtml(where) + (r.id != null ? (where ? " · " : "") + "<a href=\"" + escHtml(routeLink(r.id)) + "\">open in ClimbMatch</a>" : "") + "</p>" + factsHtml({ ...r, peakMetadata: e.peakMetadata });
  const warns = (o.warnings || []).map((w) => "<p><b>" + escHtml(areaWarningLabel(w.kind) + (w.area_name ? ", " + w.area_name : "")) + ":</b> " + escHtml(w.text) + " <span class=\"muted\">Until " + escHtml(shortDate(w.ends)) + "</span></p>");
  const live = withoutRoadTags(acts), flagged = flaggedFrom(routeKw({ ...r, activity: live }), live);
  if (flagged.length) warns.push("<p><b>Hazards climbers reported lately:</b> " + escHtml(flagged.map((f) => f.label + " (" + recentReportCount(f) + ")").join(", ")) + "</p>");
  if (o.warningsFailed) warns.push("<p>Access warnings could not be checked when this was printed.</p>");
  if (warns.length) h += "<div class=\"warn\">" + warns.join("") + "</div>";

  const beta = (Array.isArray(r.beta) ? r.beta : [r.beta]).map(str).filter(Boolean), it = r.itinerary && Array.isArray(r.itinerary.days) ? r.itinerary : null, cr = r.crowds || {};
  h += group("About this " + noun, (r.overview || r.desc ? para(r.overview || r.desc) : "") + sec("What it takes", takesHtml(r)) + sec("About the peak", e.peakMetadata && e.peakMetadata.geology ? para(e.peakMetadata.geology) : ""));
  h += group("Getting there", sec("The drive", roadHtml(r, acts)) + sec(crag ? "Parking" : "Trailhead", startHtml(r, crag, area)) + sec("Access and permits", accessHtml(r)) + sec("Approach", approachHtml(r, crag)));
  h += group("The climb", (o.toposFailed ? "<p class=\"muted\">The topo photos could not be read, so this sheet prints without them.</p>" : topoHtml(r, o.topos)) + sec("Section by section", breakdownHtml(r)) + sec("Beta", /* where the crux is heads Beta, as on the page's Overview (2026-12-25), not the facts grid */ (str(r.crux) ? "<p><b>Crux:</b> " + escHtml(str(r.crux)) + "</p>" : "") + beta.map(para).join("")) + sec("Tips", list(r.proTips))
    + sec("Descent", descentBeta(r) ? para(descentBeta(r)) : "") + sec(rappelHeading(r), rappelHtml(r)));
  h += group("Gear", gearHtml(r));
  h += group("The plan", (crag ? "" : sec("Distance and time", legsHtml(r, o.calc))) + (it && it.days.length ? sec("Day by day", (str(it.totalNote) ? "<p>" + escHtml(str(it.totalNote)) + "</p>" : "") + itinDaysHtml(it) + (str(it.cal) ? "<p>" + escHtml(str(it.cal)) + "</p>" : "")) : "")
    + sec("Camps and bivies", campHtml(r, acts)) + sec("Season", seasonHtml(r)) + sec("Crowds", kv([["Parties per season", cr.estimatePerSeason], ["Peak traffic", cr.peakTraffic]])));
  h += group("Safety", safetyHtml(r, e, { area, county: o.county }));
  h += group("Waypoints", waypointsHtml(r));
  h += group("What climbers reported", o.reportsFailed ? "<p class=\"muted\">" + (acts.length ? "Not every climber’s report could be read, so the reports below are not all of them." : "Climbers’ reports could not be read, so this sheet prints without them.") + "</p>" + (acts.length ? reportsHtml(r, acts) : "") : reportsHtml(r, acts));
  return h + "<p class=\"end\">Conditions, access and the " + noun + " itself change: check recent reports before you go. Made with ClimbMatch.</p></div>";
}
/* rappelHeaderLabel reads "RAPPELS · 8 RAPPELS"; the count alone is the heading here. */
function rappelHeading(r) { const l = str(rappelHeaderLabel(r)).split(" · ").pop().toLowerCase(); return l ? cap(l) : "Rappels"; }
