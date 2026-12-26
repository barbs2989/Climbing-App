// The area page's new sections (2026-10-15): ABOUT, AREA FACTS, CLIMBS HERE (the chart), GRADE
// SPREAD, the pending-edits banner and the month strip. Mounted by AreaPage in DbAreaBrowser.jsx;
// GETTING THERE and TOP RATED live there too (one needs the browser's Directions gate literal,
// the other its RouteRow). `C` arrives as a prop — this file must not import ClimbMatchCore.
//
// Honesty rules these sections keep:
//   - a fact that is not stored is not printed (no "Unknown", no zero posing as a value);
//   - the chart's headline is the SUM OF ITS BARS, and a remainder the bars do not show is
//     said in words ("+N not typed") rather than hidden in the headline;
//   - the grade spread draws ONE discipline on ONE scale at a time, and offers every discipline the area
//     has as a chip (and every scale that discipline is really graded on there: one holding under 5% of
//     the discipline's graded climbs is a filing stray and gets no chip, see SCALE_MIN_SHARE).
import { foldKeepingPlace } from "./keepPlace.js";
import { useState } from "react";
import { AREA_EDIT_FIELDS, MONTH_ABBR, areaValueLabel, monthsLabel, myPendingAreaEdits } from "./areaFields";
import { DISC_COLORS } from "./disciplines";
import { DISC_LABELS as DL, DISC_SHORT as DS } from "./discLabels";
import { EditIconButton } from "./areaChrome";
import ActionIcon from "../src/components/ActionIcon.tsx";
import EmptyState from "../src/components/EmptyState.tsx";
import Chevron from "../src/components/Chevron.tsx";
import { useWideScreen } from "./wideLayout.js";
import { FONT_DISPLAY } from "./fonts.js";

const card = C => ({ background: C.card, borderRadius: 12, padding: "12px 16px", marginBottom: 12 }); /* a quiet card: no outline (owner 2026-12-25, the page-by-page mock-ups) */
// THE AREA SHEET (owner, 2026-11-11: "create borders between each section so it reads nicely"): the area page's
// top sections sit in ONE bordered sheet, split by 1px rules, instead of a stack of floating cards with 12px gaps
// between them -- the gaps and card padding were most of the height you scrolled past to reach the areas below.
export const areaSheet = C => ({ background: C.card, borderRadius: 12, marginBottom: 16, overflow: "hidden" });
export const areaSection = (C, first) => ({ padding: "12px 16px", borderTop: first ? "none" : "1px solid " + C.border });
const headRow = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 };
const Head = ({ children, C }) => <div role="heading" aria-level={3} style={{fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{children}</div>;

// ── ABOUT ──
// A long description opens at about nine lines with a Read more (owner's note, 2026-10-28: "expand each section
// with more detail and not take too much screen space") -- the route page's comment clamp, ClampText, is the
// model. A short one renders whole, with no button.
// In the area sheet (`flat`) it opens at about four lines, fading out, with Show more (owner, 2026-11-11: "a
// dropdown after a certain amount of text").
const ABOUT_CLAMP_CHARS = 600, ABOUT_CLAMP_PX = 188, ABOUT_FLAT_CHARS = 260, ABOUT_FLAT_PX = 86;
export function AboutCard({ area, C, onEdit, flat, first }) {
  const [open, setOpen] = useState(false);
  const blurb = area.blurb && String(area.blurb).trim();
  const long = !!blurb && blurb.length > (flat ? ABOUT_FLAT_CHARS : ABOUT_CLAMP_CHARS);
  const clampPx = flat ? ABOUT_FLAT_PX : ABOUT_CLAMP_PX;
  return <div style={flat ? areaSection(C, first) : card(C)}>
    <div style={headRow}><Head C={C}>{flat ? "Description" : "About"}</Head>{onEdit ? <EditIconButton C={C} onClick={() => onEdit("blurb")} title={"Edit the description of " + area.name} /> : null}</div>
    {blurb
      ? <>
        <div style={long && !open ? { maxHeight: clampPx, overflow: "hidden", WebkitMaskImage: "linear-gradient(to bottom, #000 70%, transparent)", maskImage: "linear-gradient(to bottom, #000 70%, transparent)" } : null}>
          {blurb.split(/\n{2,}/).map((p, i) => <div key={i} style={{ fontSize: 13, color: C.textSub, lineHeight: 1.6, marginTop: i ? 8 : 0, overflowWrap: "anywhere" }}>{p}</div>)}
        </div>
        {long ? <button onClick={(e) => foldKeepingPlace(e, () => setOpen(!open), open)} aria-expanded={open} style={{minHeight:44, background: "none", border: "none", padding: "8px 0 0", color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{open ? "Show less" : flat ? "Show more" : "Read more"}</button> : null}
      </>
      : <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.5 }}>{"No description yet. Climbed here? "}{onEdit ? <button onClick={() => onEdit("blurb")} style={{ background: "none", border: "none", padding: 0, color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Tell people what it is like</button> : "Tell people what it is like"}{"."}</div>}
  </div>;
}

// ── Month strip ──
export function MonthStrip({ months, C, compact }) {
  const on = new Set((months || []).map(Number));
  return <div role="img" aria-label={"Season: " + monthsLabel(months)} style={{ display: "flex", gap: 2 }}>
    {MONTH_ABBR.map((m, i) => <div key={m} style={{ flex: 1, textAlign: "center" }}>
      <div style={{ height: compact ? 6 : 8, borderRadius: 4, background: on.has(i + 1) ? C.green : "rgba(255,255,255,0.08)" }} />
      {compact ? null : <div style={{ fontSize: 9.5, color: on.has(i + 1) ? C.text : C.textMuted, marginTop: 3, fontWeight: on.has(i + 1) ? 700 : 500 }}>{m[0]}</div>}
    </div>)}
  </div>;
}

// ── MOST LOGGED HERE — twelve bars, the month's share of the busiest month ──
// Counts from area_logged_months (0403): what climbers actually logged under this area, by calendar
// month. Drawn only when something was logged; the label names the months at half the peak or more.
export function LoggedMonthStrip({ counts, C }) {
  const max = Math.max(...counts);
  const desc = MONTH_ABBR.map((m, i) => m + " " + counts[i]).join(", ");
  return <div role="img" aria-label={"Logged climbs by month: " + desc} style={{ display: "flex", gap: 2, alignItems: "flex-end" }}>
    {MONTH_ABBR.map((m, i) => <div key={m} style={{ flex: 1, textAlign: "center" }}>
      <div style={{ height: 22, display: "flex", alignItems: "flex-end" }}><div style={{ width: "100%", height: counts[i] ? Math.max(2, Math.round(counts[i] / max * 22)) : 2, borderRadius: 2, background: counts[i] ? C.blue : "rgba(255,255,255,0.08)" }} /></div>
      <div style={{ fontSize: 9.5, color: counts[i] === max ? C.text : C.textMuted, marginTop: 3, fontWeight: counts[i] === max ? 700 : 500 }}>{m[0]}</div>
    </div>)}
  </div>;
}
export function loggedTopMonths(counts) {
  const max = Math.max(...counts);
  return max > 0 ? counts.map((n, i) => (n >= max / 2 ? i + 1 : 0)).filter(Boolean) : [];
}

// ── AREA FACTS ──
// Each fact is a tile: an icon in a tinted square, the label, then the value (owner, 2026-11-23: "make the area facts
// look nicer"). The icon and tint are keyed by the label and are decoration only -- the label still says what it is.
// `loggedMonths`: the twelve counts from useAreaLoggedMonths, or null to draw no MOST LOGGED strip.
const FACT_LOOK = { Rock: ["rock", "orange"], Faces: ["explore", "teal"], Elevation: ["mountain", "blue"], "Walk-in": ["clock", "green"], Parking: ["car", "amber"], Season: ["calendar", "green"] };
const factLbl = C => ({ fontSize: 11, fontWeight: 700, color: C.label, letterSpacing: 0.3, textTransform: "uppercase" });
function FactTile({ label, value, C }) {
  const [icon, tone] = FACT_LOOK[label] || ["info", "teal"];
  // A long value (a parking lot described in a sentence) takes the whole row rather than wrapping into a tall, thin tile.
  const wide = String(value).length > 22;
  return <div style={{ gridColumn: wide ? "1 / -1" : undefined, display: "flex", alignItems: "center", gap: 12, minWidth: 0, padding: "8px 12px", borderRadius: 12, background: C.surface, border: "1px solid " + C.borderLight }}>
    <span aria-hidden="true" style={{ width: 32, height: 32, flexShrink: 0, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", background: C[tone + "Bg"] }}><ActionIcon name={icon} size={17} color={C[tone]} /></span>
    <div style={{ minWidth: 0 }}><div style={factLbl(C)}>{label}</div><div style={{ fontSize: 14, fontWeight: 700, color: C.text, lineHeight: 1.3, overflowWrap: "anywhere" }}>{value}</div></div>
  </div>;
}
// A month strip with its heading on the left and what it says on the right, on the inset surface the tiles use.
function MonthBlock({ title, summary, tone, first, children, C }) {
  return <div style={{ marginTop: first ? 0 : 12, padding: "12px 12px", borderRadius: 12, background: C.surface, border: "1px solid " + C.borderLight }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 8 }}><span style={factLbl(C)}>{title}</span><span style={{ fontSize: 13, fontWeight: 700, color: C[tone] }}>{summary}</span></div>
    {children}
  </div>;
}
// A fact this area does not have on file yet: the same tile, muted, saying so -- and, where the climber can edit the
// area, a button that opens the editor AT that field (owner note 2026-11-25: "It should show all even if there's no
// data for it so that we can allow users to add that information via the edit"). Mountain Project and theCrag both
// print an area's empty fields as an invitation to add them rather than hiding the row.
// `instead`: what the tile says when the fact is known from elsewhere (a wall under a crag that holds the parking).
function MissingFactTile({ label, field, onEdit, C, instead }) {
  const [icon] = FACT_LOOK[label] || ["info"];
  const inner = <>
    <span aria-hidden="true" style={{ width: 32, height: 32, flexShrink: 0, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", background: C.card, border: "1px dashed " + C.border }}><ActionIcon name={icon} size={17} color={C.textMuted} /></span>
    {/* The label is one word and stays on one line: in a half-width tile "WALK-IN" broke at its hyphen into "WALK-" over "IN" (mobile audit, 2026-12-24). */}
    <div style={{ minWidth: 0, flex: 1, textAlign: "left" }}><div style={{ ...factLbl(C), whiteSpace: "nowrap" }}>{label}</div><div style={{ fontSize: 13, fontStyle: "italic", color: C.textMuted, lineHeight: 1.3, overflowWrap: "anywhere" }}>{instead || "Not on file yet"}</div>
      {/* + Add sits UNDER the words, not beside them: in a phone's half-width tile it left 47px, and "Not on file yet" broke over three lines (audit, 2026-12-25). */}
      {onEdit ? <div aria-hidden="true" style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3, marginTop: 2, color: C.blue }}>{instead ? "+ Add its own" : "+ Add"}</div> : null}</div>
  </>;
  const st = { gridColumn: instead ? "1 / -1" : undefined, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, minWidth: 0, minHeight: 52, padding: "8px 12px", borderRadius: 12, background: C.surface, border: "1px dashed " + C.border, width: "100%", font: "inherit" };
  return onEdit
    ? <button type="button" onClick={() => onEdit(field)} aria-label={"Add " + label.toLowerCase() + " — " + (instead || "not on file yet")} style={{ ...st, cursor: "pointer" }}>{inner}</button>
    : <div style={st}>{inner}</div>;
}
// Parking names that are the import's placeholders, not a name: a pin under one of these reads as "pinned".
const PLACEHOLDER_PARKING = ["Trailhead", "Parking"];
// `cragParking`: the name of the crag above whose parking this wall uses (Getting there draws it), or null. Without it the
// card said a wall's parking was "Not on file yet" while Getting there, on the same page, named the lot (audit, 2026-12-25).
// `storedOnly`: an area above the crags (a region or range) that holds a fact of its own shows what is on file and asks
// for nothing: its page has no editor, so a "missing" tile there would be an Add that opens nothing.
/** @param {{ area: any, C: any, uElev?: any, onEdit?: any, loggedMonths?: number[] | null, cragParking?: string | null, storedOnly?: boolean }} props */
export function AreaFactsCard({ area, C, uElev, onEdit, loggedMonths, cragParking = null, storedOnly = false }) {
  // facts: [label, value, field] on file. missing: [label, field] -- EVERY fact the card knows is listed, on file or
  // not (owner, 2026-11-25), each with the AREA_EDIT_FIELDS key its Add opens. check:area-page-honest reads both.
  const facts = [], missing = [];
  const logged = Array.isArray(loggedMonths) && loggedMonths.length === 12 && loggedMonths.some(n => Number(n) > 0) ? loggedMonths.map(Number) : null;
  const loggedTotal = logged ? logged.reduce((a, n) => a + n, 0) : 0;
  if (area.rock) facts.push(["Rock", String(area.rock).replace(/^./, s => s.toUpperCase()), "rock"]); else missing.push(["Rock", "rock"]);
  if (area.aspect) facts.push(["Faces", area.aspect === "varies" ? "Varies" : area.aspect, "aspect"]); else missing.push(["Faces", "aspect"]);
  if (area.elevation_ft) facts.push(["Elevation", uElev ? uElev(area.elevation_ft) : area.elevation_ft.toLocaleString() + " ft", "elevation_ft"]); else missing.push(["Elevation", "elevation_ft"]);
  if (area.approach_min != null && area.approach_min > 0) facts.push(["Walk-in", "about " + area.approach_min + " min", "approach_min"]); else missing.push(["Walk-in", "approach_min"]);
  const parkName = area.parking_name && !PLACEHOLDER_PARKING.includes(area.parking_name) ? area.parking_name : null;
  if ((area.parking_lat != null && area.parking_lng != null) || parkName) facts.push(["Parking", parkName || "Pinned on the map", "parking_pin"]); else missing.push(["Parking", "parking_pin"]);
  const season = Array.isArray(area.season_months) && area.season_months.length ? area.season_months : null;
  if (!season) missing.push(["Season", "season_months"]);
  if (storedOnly) missing.length = 0;
  if (storedOnly && !facts.length && !season) return null;
  // The pencil opens at the first fact still missing, else at the first one on file.
  const pencilAt = missing.length ? missing[0][1] : facts.length ? facts[0][2] : "season_months";
  return <div style={{...(card(C)),border:"none",boxShadow:"none"}}>
    <div style={headRow}><Head C={C}>Area facts</Head>{onEdit ? <EditIconButton C={C} onClick={() => onEdit(pencilAt)} title={"Edit the facts about " + area.name} /> : null}</div>
    {facts.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
      {facts.map(([l, v]) => <FactTile key={l} label={l} value={v} C={C} />)}
    </div> : null}
    {season ? <MonthBlock title="Season" summary={monthsLabel(season)} tone="green" first={!facts.length} C={C}><MonthStrip months={season} C={C} /></MonthBlock> : null}
    {logged ? <MonthBlock title="Most logged here" summary={monthsLabel(loggedTopMonths(logged)) + " · " + loggedTotal.toLocaleString() + " log" + (loggedTotal !== 1 ? "s" : "")} tone="blue" first={!facts.length && !season} C={C}><LoggedMonthStrip counts={logged} C={C} /></MonthBlock> : null}
    {/* What is on file comes first; the facts still missing follow it, each one an Add. */}
    {missing.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginTop: facts.length || season || logged ? 12 : 0 }}>
      {missing.map(([l, k]) => ({ l, k, instead: k === "parking_pin" && cragParking ? "Same parking as " + cragParking : null })).sort((a, b) => Number(!!a.instead) - Number(!!b.instead)) /* the full-width tile last, so it leaves no hole in the grid */
        .map(({ l, k, instead }) => <MissingFactTile key={l} label={l} field={k} onEdit={onEdit} C={C} instead={instead} />)}
    </div> : null}
  </div>;
}

// ── CLIMBS HERE — one bar per discipline, over the subtree ──
// Each bar is a BUTTON that opens the Route finder on that discipline (when the finder can
// filter on it); the bar's own label and count sit beside it, so identity never rests on the
// colour alone. Headline = sum of the bars; anything the bars cannot show is said under them.
// `bare`: drawn inside the grade-spread disclosure (no card of its own, no repeated heading).
export function ClimbsChart({ stats, loading, error, C, discOptions, onDisc, children, bare }) {
  const rows = stats && Array.isArray(stats.by_disc) ? stats.by_disc.filter(d => d && d.n > 0) : [];
  const sum = rows.reduce((a, d) => a + Number(d.n), 0);
  const total = stats ? Number(stats.total) || 0 : 0;
  const max = rows.length ? Math.max(...rows.map(d => Number(d.n))) : 0;
  const can = disc => !!(onDisc && discOptions && discOptions.includes(disc));
  return <div style={bare ? { marginTop: 8 } : card(C)}>
    <div style={headRow}><Head C={C}>{bare ? "By type" : "Climbs here"}</Head>{rows.length ? <span style={{ fontSize: 13, color: C.textSub, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{sum.toLocaleString() + " climb" + (sum !== 1 ? "s" : "")}</span> : null}</div>
    {loading && !stats ? <div style={{ fontSize: 12, color: C.textMuted }}>Counting…</div> : null}
    {error && !stats ? <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.5 }}>Couldn't count the climbs here just now — check your connection and try again.</div> : null}
    {stats && !rows.length ? <EmptyState C={C} icon="chart" style={{ padding: "12px 16px 8px" }}>No climbs filed here yet.</EmptyState> : null}
    {rows.map(d => {
      const label = DS[d.disc] || DL[d.disc] || d.disc, n = Number(d.n), pct = max ? Math.max(2, Math.round(n / max * 100)) : 0, col = DISC_COLORS[d.disc] || C.blue;
      const inner = <>
        <span style={{ width: 92, flexShrink: 0, fontSize: 13, fontWeight: 600, color: C.text, textAlign: "left", overflowWrap: "anywhere" }}>{label}</span>
        <span aria-hidden="true" style={{ flex: 1, minWidth: 0, height: 12, display: "flex", alignItems: "center" }}><span style={{ width: pct + "%", height: 12, borderRadius: "0 4px 4px 0", background: col }} /></span>
        <span style={{ width: 54, flexShrink: 0, fontSize: 13, fontWeight: 700, color: C.textSub, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{n.toLocaleString()}</span>
      </>;
      const st = { display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 36, padding: "2px 0", background: "none", border: "none", cursor: can(d.disc) ? "pointer" : "default", textAlign: "left" };
      return can(d.disc)
        ? <button key={d.disc} onClick={() => onDisc(d.disc)} aria-label={label + " — " + n.toLocaleString() + " climb" + (n !== 1 ? "s" : "") + ", open in Route finder"} style={st}>{inner}</button>
        : <div key={d.disc} role="img" aria-label={label + " — " + n.toLocaleString() + " climb" + (n !== 1 ? "s" : "")} style={st}>{inner}</div>;
    })}
    {stats && total > sum ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 4 }}>{"+" + (total - sum).toLocaleString() + " filed with no type"}</div> : null}
    {children}
  </div>;
}

// ── GRADE SPREAD — columns over one discipline's grades ──
// THE DISCIPLINE PICKER (owner, 2026-11-18: "grade spread needs to have trad, sport, top rope be it's own
// discipline. Make sure every dicipline is its own chip if there's that type of climbing in that area"): one
// chip per DISCIPLINE with a graded climb here (area_climb_stats.by_grade_disc, 0476), in this order. It was one
// chip per grading scale, which drew trad, sport and top rope as a single "Rock". A discipline graded on more
// than one scale here (alpine: 5.x and Class) gets a second chip row for the scale.
// A SLIVER IS NOT A SCALE (owner, 2026-11-18, "do what you recommend"): Washington's Sport chip offered
// "5.x · Class" for 3 climbs filed on a Class grade out of 4,938, and Bouldering "5.x · V" for a handful, so
// nearly every chip grew a second row and the chart moved down for nothing. A scale holding less than this share
// of the picked discipline's graded climbs here gets no chip. Those few climbs are then on no chart; they are
// still counted under "Climbs here by type" and listed in the Route finder.
const SCALE_MIN_SHARE = 0.05;
const DISC_ORDER = ["trad", "sport", "toprope", "bouldering", "alpine", "ice", "mixed", "aid", "mountaineering", "scrambling", "hiking"];
const ROPED_ROCK = ["trad", "sport", "toprope"];
const SYS_ORDER = ["yds", "v", "wi", "m", "aid", "class", "snow"];
const SYS_PICK = { yds: "5.x", v: "V", wi: "WI", m: "M", aid: "Aid", class: "Class", snow: "Snow" };
const SYS_NAME = { yds: "rock grades", v: "V grades", wi: "ice grades", m: "mixed grades", aid: "aid grades", class: "class grades", snow: "snow grades" };
const discName = d => d ? (DL[d] || d) : "No type";
// The chart's rows, one per (discipline, scale, bucket). A response cached from before 0476 has no
// by_grade_disc: its by_grade rows are drawn with no discipline, so the scale chips alone remain.
function spreadRows(stats) {
  const src = stats && Array.isArray(stats.by_grade_disc) ? stats.by_grade_disc : stats && Array.isArray(stats.by_grade) ? stats.by_grade : [];
  return src.filter(g => g && g.n > 0 && g.sys).map(g => ({ disc: g.disc || "", sys: g.sys, b: Number(g.bucket), n: Number(g.n) }));
}
export function bucketLabel(sys, b) {
  b = Number(b);
  if (sys === "yds") return "5." + b;
  if (sys === "v") return b < 0 ? "VB" : "V" + b;
  if (sys === "wi") return "WI" + b;
  if (sys === "m") return "M" + b;
  if (sys === "aid") return "A" + b;
  if (sys === "class") return "Class " + b;
  return String(b);
}
// THE COUNT AXIS (owner, 2026-11-18: "there should be a number on the y axis to give context to how many
// climbs"): the tick values up the left of the chart, 0 first. The top tick is the first round number at or
// above the tallest column, in at most four steps of 1, 2 or 5 times a power of ten, so every tick is a whole
// number of climbs and the bars are drawn against the top tick, not against the tallest column.
const Y_AXIS_W = 24, Y_GAP = 5;
export function countAxis(max) {
  max = Math.max(1, Math.ceil(Number(max) || 0));
  for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) {
    const step = m * p, n = Math.ceil(max / step);
    if (n <= 4) return Array.from({ length: n + 1 }, (_, i) => i * step);
  }
}
// What a scale's labels all start with: on a crowded phone axis it is printed once, and the columns carry the number.
const AXIS_PREFIX = { yds: "5.", v: "V", wi: "WI", m: "M", aid: "A" }; /*disc-label-exempt: keyed by grading scale; "A" is how an aid GRADE starts (A2), not the discipline's name*/
const countTick = t => t >= 1000 ? (t / 1000) + "k" : String(t);
// Whether GradeSpread would draw anything: the area page lays the two charts side by side on the
// website only when both exist.
export function hasGradeSpread(stats) {
  return spreadRows(stats).length > 0;
}
// `standalone` draws it as its own card (beside CLIMBS HERE on the website) instead of a ruled
// section under the discipline bars.
// `bare`: no wrapper (the disclosure draws the section). `onGrade(sys, bucket, disc)`: each column is a button
// that opens the Route finder on that grade and discipline -- the chart is the way into the finder, not a picture
// beside it.
// ON THE WEBSITE THE PICKERS ARE DROPDOWNS (owner note, 2026-12-23: "the disciplines of mountaineering and scrambling
// are too low. Maybe we just need a dropdown to select?"). The phone's one scrolling row hides its scrollbar, so with a
// mouse the last disciplines (mountaineering, scrambling) sat cut off past the card's edge. The phone keeps its row,
// which a thumb swipes (owner, 2026-12-02 restyle).
export function GradeSpread({ stats, C, standalone, bare, onGrade }) {
  const wide = useWideScreen();
  const [picked, setPicked] = useState(null);
  const [pickedSys, setPickedSys] = useState(null);
  const rows = spreadRows(stats);
  if (!rows.length) return null;
  const byDisc = {};
  for (const g of rows) byDisc[g.disc] = (byDisc[g.disc] || 0) + g.n;
  // Every discipline with a graded climb is a chip; climbs filed with no type come last. It opens on the biggest
  // of trad, sport and top rope (the owner's "start with the default as rock"), else the biggest discipline.
  const discs = [...DISC_ORDER.filter(k => byDisc[k]), ...Object.keys(byDisc).filter(k => k && !DISC_ORDER.includes(k)), ...(byDisc[""] ? [""] : [])];
  const biggest = list => list.slice().sort((x, y) => byDisc[y] - byDisc[x])[0];
  const disc = picked !== null && byDisc[picked] ? picked : biggest(discs.some(k => ROPED_ROCK.includes(k)) ? discs.filter(k => ROPED_ROCK.includes(k)) : discs);
  const mine = rows.filter(g => g.disc === disc);
  const bySys = {};
  for (const g of mine) bySys[g.sys] = (bySys[g.sys] || 0) + g.n;
  // Every scale the picked discipline is graded on is a chip too, a sliver aside (SCALE_MIN_SHARE; the biggest of
  // at most seven scales always clears 5%); it opens on the one with the most climbs. With no discipline (climbs
  // filed with no type, or an answer from before 0476) a small scale is a whole discipline, not a stray: all stay.
  const scales = [...SYS_ORDER.filter(k => bySys[k]), ...Object.keys(bySys).filter(k => !SYS_ORDER.includes(k))].filter(k => !disc || bySys[k] >= byDisc[disc] * SCALE_MIN_SHARE);
  const sys = pickedSys && bySys[pickedSys] ? pickedSys : scales.slice().sort((x, y) => bySys[y] - bySys[x])[0];
  const cols = mine.filter(g => g.sys === sys).map(g => ({ b: g.b, n: g.n })).sort((x, y) => x.b - y.b);
  if (!cols.length) return null;
  // Fill the gaps so the axis is a scale, not a list of whatever happened to exist.
  const lo = cols[0].b, hi = cols[cols.length - 1].b, full = [];
  for (let b = lo; b <= hi; b++) { const f = cols.find(c => c.b === b); full.push({ b, n: f ? f.n : 0 }); }
  const max = Math.max(...full.map(c => c.n));
  const axis = countAxis(max), top = axis[axis.length - 1];
  const W = 100, H = 56, gap = 2, bw = (W - gap * (full.length - 1)) / full.length;
  const label = c => bucketLabel(sys, c.b);
  // EVERY GRADE IS NAMED (owner note, 2026-12-23: "I would like to show all the grades or we don't show 5.3, 5.5, 5.7,
  // 5.9, 5.11 or 5.13"), ON ONE LINE, EACH UNDER ITS OWN BAR (owner note, 2026-12-25: "I don't like how grade spread on
  // x axis has the grade not aligned"). Sixteen whole labels do not fit side by side on a phone ("5.145.15" ran together
  // at 390 and 320px), and the first answer dropped every second one to a line of its own, which read as a ragged axis.
  // So with more than nine columns there the scale's prefix ("5.", "V") is printed ONCE, at the left where the count
  // axis leaves room, and each column carries its number alone: 5. 0 1 2 ... 15. The website has the width for whole labels.
  const prefix = AXIS_PREFIX[sys];
  const crowded = !wide && full.length > 9 && !!prefix;
  const short = c => sys === "v" && c.b < 0 ? "B" : String(c.b);
  const desc = full.filter(c => c.n).map(c => label(c) + ": " + c.n).join(", ");
  const named = discs.some(k => k);
  // UNDERLINED TEXT, NOT OUTLINED PILLS (owner, 2026-12-02 restyle): the picked one is the text colour over an orange rule, the
  // look of the Climbs list's sort control. Still buttons that say aria-pressed, still one scrolling row.
  const chip = on => ({ boxSizing: "border-box", flexShrink: 0, minHeight: 44, padding: "8px 12px", margin: "0 -8px", border: "none", borderBottom: "2px solid " + (on ? C.brand : "transparent"), borderRadius: 0, background: "none", color: on ? C.text : C.textMuted, fontSize: 13, fontWeight: 700, lineHeight: 1.25, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" });
  /* The words stay 16px apart, and each tab reaches 8px into that space on both sides (its padding, handed back as margin), so two tabs meet and "Ice" and "Aid" are 42px targets, not 22px (mobile audit, 2026-12-23). */
  const chipRow = { display: "flex", gap: 16, overflowX: "auto", marginBottom: 8, borderBottom: "1px solid " + C.borderLight };
  const pick = { flex: "0 1 auto", minWidth: 150, maxWidth: "100%", minHeight: 44, boxSizing: "border-box", padding: "12px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.surface, color: C.text, fontSize: 14, fontWeight: 700, cursor: "pointer" };
  return <div style={bare ? null : standalone ? card(C) : { marginTop: 12, paddingTop: 12, borderTop: "1px solid " + C.border }}>
    <div style={{ ...headRow, marginBottom: 8 }}><Head C={C}>Grade spread</Head>{scales.length > 1 ? null : <span style={{ fontSize: 12, color: C.textMuted }}>{SYS_NAME[sys] || sys}</span>}</div>
    {wide && (named || scales.length > 1) ? <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
      {named ? <select aria-label="Grade spread discipline" value={disc} onChange={e => { setPicked(e.target.value); setPickedSys(null); }} style={pick}>{discs.map(k => <option key={k || "none"} value={k}>{discName(k)}</option>)}</select> : null}
      {scales.length > 1 ? <select aria-label="Grade spread grading scale" value={sys} onChange={e => setPickedSys(e.target.value)} style={pick}>{scales.map(k => <option key={k} value={k}>{SYS_PICK[k] || k}</option>)}</select> : null}
    </div> : null}
    {named && !wide ? <div role="group" aria-label="Grade spread discipline" className="cm-hscroll" style={chipRow}>
      {discs.map(k => <button key={k || "none"} onClick={() => { setPicked(k); setPickedSys(null); }} aria-pressed={k === disc} style={chip(k === disc)}>{discName(k)}</button>)}
    </div> : null}
    {scales.length > 1 && !wide ? <div role="group" aria-label="Grade spread grading scale" className="cm-hscroll" style={chipRow}>
      {scales.map(k => <button key={k} onClick={() => setPickedSys(k)} aria-pressed={k === sys} aria-label={SYS_NAME[k] || k} style={chip(k === sys)}>{SYS_PICK[k] || k}</button>)}
    </div> : null}
    <div style={{ display: "flex", gap: Y_GAP }}>
    <div aria-hidden="true" style={{ position: "relative", width: Y_AXIS_W, flexShrink: 0, height: 56 }}>
      {axis.map(t => <span key={t} style={{ position: "absolute", right: 0, bottom: (t / top * 100) + "%", transform: "translateY(50%)", fontSize: 9.5, lineHeight: 1, color: C.textMuted, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{countTick(t)}</span>)}
    </div>
    <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
    <svg role="img" aria-label={(disc ? discName(disc) + " climbs" : "Climbs") + " by grade (" + (SYS_NAME[sys] || sys) + "): " + desc} viewBox={"0 0 " + W + " " + H} preserveAspectRatio="none" style={{ width: "100%", height: 56, display: "block" }}>
      {axis.map(t => t ? <line key={"t" + t} x1={0} x2={W} y1={H - t / top * H} y2={H - t / top * H} stroke={C.border} strokeWidth={1} vectorEffect="non-scaling-stroke" /> : null)}
      {full.map((c, i) => { const h = Math.max(c.n ? 1.5 : 0, c.n / top * H); return <rect key={c.b} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx={0} fill={C.actionSolid} />; })}
    </svg>
    {/* THE TAP COLUMNS SIT ON THE BARS AND TOUCH EACH OTHER (mobile audit, 2026-12-23). They were spaced 2px apart while the
        bars are spaced 2% apart, so the last column sat about 6px off its bar, and the 2px strip between two columns
        reached neither: a thumb landing there opened nothing (measured: 17px of reach on a 17px column). The row now
        uses the bars' own 2% gap and every column reaches half of it on each side. */}
    {onGrade && gradeFinderRange(sys, lo) ? <div style={{ position: "absolute", inset: 0, display: "flex", gap: gap + "%" }}>
      {full.map(c => c.n ? <button key={c.b} onClick={() => onGrade(sys, c.b, disc)} aria-label={label(c) + ": " + c.n.toLocaleString() + " climb" + (c.n !== 1 ? "s" : "") + ", open in Route finder"} style={{ flex: 1, minWidth: 0, margin: "0 -" + gap / 2 + "%", background: "transparent", border: "none", padding: 0, cursor: "pointer" }} /> : <span key={c.b} aria-hidden="true" style={{ flex: 1, minWidth: 0, margin: "0 -" + gap / 2 + "%" }} />)}
    </div> : null}
    </div>
    </div>
    {/* THE LABELS USE THE BARS' OWN SPACING (2026-12-25). The row was spaced 2px apart while the bars are spaced 2% apart, so
        the first and last labels sat about 2px off their bars' centres. Same gap, same width: label i is centred on bar i.
        The picture's aria-label already reads every count, so the row is not read out a second time. */}
    <div aria-hidden="true" style={{ display: "flex", marginTop: 3, fontSize: wide ? 11 : 9.5, lineHeight: 1.25, color: C.textMuted, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
      <div style={{ width: Y_AXIS_W + Y_GAP, flexShrink: 0, boxSizing: "border-box", paddingRight: 1, textAlign: "right", fontWeight: 700 }}>{crowded ? prefix : null}</div>
      <div data-cm-grade-axis="" style={{ flex: 1, minWidth: 0, display: "flex", gap: gap + "%" }}>
        {full.map(c => <div key={c.b} style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "center" }}>{crowded ? short(c) : label(c)}</div>)}
      </div>
    </div>
  </div>;
}

// The Route finder filter a grade column opens: that bucket on the finder's own scale labels
// (RouteFinderPanel GRADE_SCALES), with the disciplines graded on that scale. null = not offered.
const SYS_DISCS = { yds: ["sport", "trad", "toprope"], v: ["bouldering"], wi: ["ice"], m: ["mixed"], aid: ["aid"], class: ["scrambling"] };
export function gradeFinderRange(sys, b) {
  b = Number(b);
  if (!SYS_DISCS[sys] || !isFinite(b)) return null;
  if (sys === "yds") return b >= 10 ? ["5." + b + "a", "5." + b + "d"] : ["5." + b, "5." + b];
  if (sys === "v") return b < 0 ? ["VB", "VB"] : ["V" + b, "V" + b];
  if (sys === "aid") return ["A" + b + "/C" + b, "A" + b + "/C" + b];
  const l = bucketLabel(sys, b);
  return [l, l];
}
// `disc`: the discipline chip the column was drawn under. The caller passes it only when the finder can filter
// that discipline on that scale; without it the finder opens on every discipline graded on the scale.
// A Class 5 bar is roped rock, which mountaineering and scrambling never are (the finder offers them Class 1-4 only,
// scaleOptions), so it opens on alpine, where Class 5 lives, instead of a range the finder would drop.
const UNROPED_DISCS = { mountaineering: 1, scrambling: 1 };
export function gradeFinderFilters(sys, b, stats, disc) {
  const r = gradeFinderRange(sys, b);
  if (!r) return null;
  if (sys === "class" && b >= 5 && (disc ? UNROPED_DISCS[disc] : true)) return { discs: ["alpine"], gSys: sys, gLo: r[0], gHi: r[1], sortBy: "lr" };
  if (disc) return { discs: [disc], gSys: sys, gLo: r[0], gHi: r[1], sortBy: "lr" };
  const here = stats && Array.isArray(stats.by_disc) ? stats.by_disc.filter(d => d && d.n > 0).map(d => d.disc) : [];
  const discs = SYS_DISCS[sys].filter(d => here.includes(d));
  return { discs: discs.length ? discs : SYS_DISCS[sys], gSys: sys, gLo: r[0], gHi: r[1], sortBy: "lr" };
}

// ── GRADE SPREAD, with CLIMBS HERE behind a dropdown (owner, 2026-11-11: "Just show grade spread and allow
// them to dropdown to view the climbs here chart") ──
// The first section of the area sheet. With no grade spread to draw, the dropdown alone remains.
// "Climbs here by type" is CLOSED on every area until that area's own button is tapped (owner, 2026-11-24:
// "always needs to be collapsed unless you click on that exact button for that area"). The choice is NOT
// remembered: it used to be saved on the device, so opening it once opened it on every area after.
// AreaPage is keyed by the area id, so moving to another area mounts this closed again.
// NO COUNT TILES ABOVE THE CHART (owner, 2026-11-26: "we dont need the number of climbs above the grade spread chart
// ... since we already have that breakdown in the dropdown button below"). The per-discipline tiles (DiscCounts,
// added from an earlier owner note) repeated Climbs here by type, so they are gone.
const SKELETON_BARS = [28, 52, 70, 86, 64, 52, 42, 34, 26, 18, 12, 8];
export function GradeSpreadDisclosure({ stats, loading, error, C, discOptions, onDisc, onGrade, first }) {
  const [open, setOpen] = useState(false);
  const rows = stats && Array.isArray(stats.by_disc) ? stats.by_disc.filter(d => d && d.n > 0) : [];
  const typed = rows.reduce((a, d) => a + Number(d.n), 0);
  const spread = hasGradeSpread(stats);
  return <div style={areaSection(C, first)}>
    {spread ? <GradeSpread stats={stats} C={C} bare onGrade={onGrade} /> : null}
    {/* LOADING HOLDS THE LOADED SHAPE (2026-11-18): faint bars where the chart will be and "Counting…" where
        "Climbs here by type" will be, about as tall as both (145-178px measured), so every card under it does not
        drop ~150px when the counts arrive. */}
    {loading && !stats ? <div aria-busy="true">
      <div aria-hidden="true" style={{ height: 105, display: "flex", alignItems: "flex-end", gap: 4, paddingBottom: 16, boxSizing: "border-box" }}>{SKELETON_BARS.map((h, i) => <span key={i} style={{ flex: 1, height: h + "%", background: C.border, borderRadius: 2, opacity: 0.6 }} />)}</div>
      <div style={{ marginTop: 8, minHeight: 44, display: "flex", alignItems: "center", borderTop: "1px dashed " + C.border, fontSize: 13, color: C.textMuted }}>Counting…</div>
    </div> : null}
    {error && !stats ? <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.5 }}>Couldn't count the climbs here just now — check your connection and try again.</div> : null}
    {rows.length ? <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ marginTop: spread ? 8 : 0, width: "100%", textAlign: "left", minHeight: 44, display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", borderTop: spread ? "1px dashed " + C.border : "none", padding: "8px 0 0", cursor: "pointer", color: C.text }}>
      <span style={{ flex: 1, textAlign: "left", fontSize: 13, fontWeight: 700 }}>{"Climbs here by type"}</span>
      {open ? null : <span style={{ fontSize: 13, color: C.textSub, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{typed.toLocaleString() + " climb" + (typed !== 1 ? "s" : "")}</span>}
      {/* RIGHT WHEN CLOSED, DOWN WHEN OPEN, and big enough to read as the button (owner, 2026-11-25: "make the
          dropdown button on the right larger ... the collapsed view to point right at all times"). It was a 12px
          "▾" that pointed DOWN while closed: under the Grade spread chart it read as already open. */}
      <span aria-hidden="true" style={{ flexShrink: 0, width: 32, height: 32, borderRadius: "50%", background: "transparent", border: "1px solid " + C.border, display: "flex", alignItems: "center", justifyContent: "center" }}><Chevron open={open} size={20} color={C.text} /></span>
    </button> : stats && !spread ? <EmptyState C={C} icon="chart" style={{ padding: "12px 16px 8px" }}>No climbs filed here yet.</EmptyState> : null}
    {open && rows.length ? <ClimbsChart stats={stats} loading={loading} error={error} C={C} discOptions={discOptions} onDisc={onDisc} bare>{null}</ClimbsChart> : null}
  </div>;
}

// ── Awaiting review ──
// The caller's OWN edits that the owner has not checked yet (0319): "Awaiting review: Rock —
// limestone". Other climbers' pending rows are not shown; approved rows are already in the
// columns and rejected ones reach the climber through their notices.
/** @param {{ rows: any, C: any, myId?: string | null, uElev?: ((ft: number) => string) | null }} props */
export function PendingAreaEdits({ rows, C, myId, uElev = null }) {
  const mine = myPendingAreaEdits(rows, myId);
  if (!mine.length) return null;
  const latest = new Map();
  for (const r of mine) { const f = AREA_EDIT_FIELDS.find(x => x.k === r.field); if (!f) continue; if (!latest.has(r.field) || r.created_at > latest.get(r.field).created_at) latest.set(r.field, r); }
  if (!latest.size) return null;
  return <div style={{ background: C.amberBg, border: "1px solid " + C.amber + "55", borderRadius: 12, padding: "8px 12px", marginBottom: 12 }}>
    {[...latest.values()].map(r => {
      const f = AREA_EDIT_FIELDS.find(x => x.k === r.field);
      // Each field prints through its own fmt(), as the edit sheet and the Review desk do. A parking pin (a stored
      // {lat,lng,name}) read "[object Object]" here and an elevation had no unit (audit, 2026-12-25). Elevation is in the climber's units.
      const shown = f.type === "elev" && uElev ? uElev(Number(r.value)) : areaValueLabel(r.field, r.value) || String(r.value);
      return <div key={r.id || r.field} style={{ fontSize: 12, color: C.text, lineHeight: 1.4, minHeight: 24, display: "flex", alignItems: "center" }}>
        <span style={{ minWidth: 0 }}>{"Awaiting review: " + f.label.toLowerCase() + " — "}<b style={{ overflowWrap: "anywhere" }}>{shown}</b></span>
      </div>;
    })}
  </div>;
}
