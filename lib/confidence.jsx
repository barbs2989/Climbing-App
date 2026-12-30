// Per-field confidence on the route page (0307–0309): the level a climber SEES, and the one
// control that is always available — flag it.
//
//   ConfidenceCtx  — provided by App around RouteDetail: { levels: {formKey: "high"|"medium"|"low"},
//                    routeId, onFlag(formKey, label, covers) }. Null everywhere else, so the heading
//                    components in core render nothing extra outside a route page.
//   HEAD_KEYS      — section heading text → the contribute-form key whose level the heading shows.
//                    The headings come from many components (SL, CardHead, Capped titles), so the
//                    map is by TEXT, which is the one thing they share.
//   WaitingMark    — "Your edit is waiting", shown to the SENDER alone beside the heading of a field they
//                    have an edit waiting on (ctx.waiting, from the route's own _pendingEdits). The page's
//                    value does not change; the mark opens the edit sheet at that field, where the edit can
//                    be taken back or replaced (0611).
//   HeadFlag       — the flag-glyph button of a heading. ONE PLACE on every heading (owner, 2026-12-30: "flag location
//                    needs to be consistent"): the LAST thing on the heading's row, its glyph flush with the row's right
//                    edge, after Edit. SL and CardHead put it there themselves; a card's SectionFlag goes last in `action`.
//   ConfChip       — the level (High / Med. / Low, no box), beside the title. High = "locked": since 0641 the edit pencil for
//                    that field opens the edit sheet at its row, which takes a correction with a reason;
//                    only name, discipline and rock style go straight to the flag sheet (openFix).
//
// The wording is deliberately about how SURE the page is, never where a value came from:
// check:no-sources forbids source / provenance / attribution on screen, and the earlier
// per-section origin pill was removed on purpose (docs/guards/route-page.md).
import { createContext, useContext } from "react";
import { C } from "../ClimbMatchCore.jsx";
import ActionIcon from "../src/components/ActionIcon.tsx";
import { factFields } from "./cragFactField.js";

/** @type {import("react").Context<{ levels?: Record<string, string>, routeId?: unknown, onFlag?: ((key: string | null, label: unknown, covers?: { fields: string[], items?: string[] } | null) => void) | null, waiting?: Record<string, boolean> | null, onWaiting?: ((key: string) => void) | null } | null>} */
export const ConfidenceCtx = createContext(null);

// A FLAG IS FOR THE WHOLE SECTION (owner, 2026-12-30), so a heading that prints more than the one detail its level is
// read from names the rest here, by that detail's key: a flag on RAPPELS covers the table and the count note too.
/** @type {Record<string, string[]>} */
const SECTION_FIELDS = {
  beta: ["beta", "proTips", "crux"],
  haz: ["haz", "objHaz", "watchOut"],
  rack: ["rack", "rackItems", "gear", "draws", "screws", "alpineDraws"],
  ropeNote: ["ropeNote", "ropeLen", "ropeType"],
  access: ["access", "permit", "permitUrl"],
  road: ["road", "approachLogistics"],
  rap: ["rap", "rappelDetail", "rappelCountNote"],
  aspect: ["aspect", "sun", "face"],
  climate: ["climate", "season", "bestSeason"],
  seasonalGuidance: ["seasonalGuidance", "season", "bestSeason"],
};
/** @param {string} key @returns {{ fields: string[] } | null} */
export function sectionCovers(key) { return SECTION_FIELDS[key] ? { fields: SECTION_FIELDS[key] } : null; }

export const HEAD_KEYS = {
  "BETA": "beta", "PRO TIPS": "beta", "CLIMBER BETA": "beta",
  "KNOWN HAZARDS": "haz", "SEASONAL HAZARDS": "seasonalHazards",
  "GEAR & ESSENTIALS": "whatToBring", "RACK": "rack", "PADS": "pads", "ROPEWORK": "ropeNote",
  "ACCESS & REGULATIONS": "access", "ROAD CONDITIONS": "road", "GETTING THERE": "road",
  "TRAILHEAD": "approachLogistics", "APPROACH": "approach", "WALK-IN": "approach",
  "DESCENT": "descentText", "RAPPELS": "rap",
  "ROUTE BREAKDOWN": "pitchDetail",
  "CLIMATE & SEASON": "climate", "ASPECT & SUN": "aspect",
  "SEASONAL GUIDANCE": "seasonalGuidance", "CROWDS": "crowds", "CROWDS & SOLITUDE": "crowds",
  "PARTNER REQUIREMENTS": "partnerRequirements", "EMERGENCY & RESCUE": "emergency",
  /* TECHNICAL STATS / ROUTE FACTS are NOT here (owner, 2026-11-11): those cards hold a dozen fields, and
     the heading wore the GRADE's level, so a card of "Not on file yet" rows read "High · locked" on
     every crag route. The grade's chip sits on the grade itself (TechStats), and the card's pencil
     opens the editor at a field that is still open (firstEditable). */
  "CAMPING & BIVY": "bivy", "WAYPOINTS": "waypoints", "KEY WAYPOINTS": "waypoints",
  "CELL / SAT COVERAGE": "comms", "CELL COVERAGE": "comms",
  "ROUTE DESCRIPTION": "overview", "MY ITINERARY": "itinerary", "TRIP PLAN": "itinerary",
  "WAYS IN": "approachVariants",
};
// Heading text as rendered → key, tolerant of a trailing count ("CLIMBING ROUTE · 4 sections").
export function headKey(text) {
  if (typeof text !== "string") return null;
  const t = text.replace(/\s*[·—-]\s*\d.*$/, "").trim().toUpperCase().replace(/&AMP;/g, "&");
  return HEAD_KEYS[t] || null;
}
// firstEditable: which field a pencil covering several fields opens at (lib/firstEditable.js).
export { firstEditable } from "./firstEditable.js";
export const LEVEL_LABEL = { high: "High", medium: "Medium", low: "Low" };
const LEVEL_SHORT = { high: "High", medium: "Med.", low: "Low" };
const LEVEL_HELP = {
  high: "High confidence — checked and locked. If it is wrong, send a correction with your reason, or flag it.",
  medium: "Medium confidence — on file, not yet checked by a climber or ClimbMatch. You can suggest an edit, or flag it if it looks wrong.",
  low: "Low confidence — missing, inferred, or flagged. Please add or correct what you know, or flag it if it looks wrong.",
};
export function levelColors(level) {
  return level === "high" ? [C.green, C.greenBg, C.greenDim] : level === "medium" ? [C.amber, C.amberBg, C.amber + "66"] : [C.textMuted, C.surface, C.border];
}

/** @param {{label?: unknown, onOpen: () => void}} props */
export function WaitingMark({ label, onOpen }) {
  const name = (label || "this detail").toString().replace(/\s+/g, " ").trim();
  return <button data-edit-waiting="" onClick={function (e) { e.stopPropagation(); onOpen(); }} aria-label={"Your edit to " + name + " is waiting for review. Open it"} style={{ flexShrink: 0, marginLeft: 8, background: C.amberBg, border: "1px solid " + C.amber + "66", color: C.text, borderRadius: 8, fontFamily: "inherit", fontSize: 11, fontWeight: 700, lineHeight: 1.4, padding: "1px 8px", minHeight: 24, boxSizing: "border-box", display: "inline-flex", alignItems: "center", cursor: "pointer", whiteSpace: "nowrap", pointerEvents: "auto", textTransform: "none", letterSpacing: 0 }}>{"Your edit is waiting"}</button>;
}

/** @param {{level?: string, label?: unknown, compact?: boolean}} props */
export function ConfChip({ level, label, compact }) {
  if (!level) return null;
  const [col] = levelColors(level);
  const name = (label || "this detail").toString().replace(/\s+/g, " ").trim();
  // Quiet by design (owner, 2026-12-17): the level is a short word in the level's colour with no box
  // ("High" / "Med." / "Low", never "locked" — the aria-label and the tooltip still say it).
  return <span title={LEVEL_HELP[level]} aria-label={name + ": " + LEVEL_LABEL[level] + " confidence" + (level === "high" ? ", locked" : "")} style={{ flexShrink: 0, marginLeft: compact ? 4 : 8, fontSize: 10, fontWeight: 700, letterSpacing: 0.3, textTransform: "uppercase", color: col, lineHeight: 1.6, whiteSpace: "nowrap", opacity: level === "low" ? 0.85 : 1 }}>{LEVEL_SHORT[level]}</span>;
}

/** A heading's flag button. The LAST child of the heading's row, always (see the top of this file).
 *  34px, drawn as a 12px glyph flush with the right edge: the negative margins hand the extra back, to the right into the
 *  card's padding and never to the left over Edit. It sits in section headers that are themselves controls, so a thumb
 *  that missed a 24px flag folded the section instead (mobile audit, 2026-12-23). WCAG 2.5.8 asks 24.
 * @param {{label?: unknown, onFlag: () => void}} props */
export function HeadFlag({ label, onFlag }) {
  const name = (label || "this detail").toString().replace(/\s+/g, " ").trim();
  return <button data-head-flag="" onClick={function (e) { e.stopPropagation(); onFlag(); }} title={"Flag " + name + " as wrong"} aria-label={"Flag " + name + " as wrong"} style={{ flexShrink: 0, background: "transparent", border: "none", color: C.textMuted, padding: 0, minHeight: 34, minWidth: 34, margin: "-5px -11px -5px 0", boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", pointerEvents: "auto" }}><ActionIcon name="flag" size={12} color={C.textMuted}/></button>;
}

/** The flag on a card of many facts (TECHNICAL STATS, THE CLIMB, GEAR & SAFETY...): no level, because the facts have
 *  their own, and one flag for all of them. `items` are the facts the card shows, as printed. A card whose heading does
 *  not say its detail's name (SEASON, WHAT IT TAKES) gives that detail's key in `k` instead.
 * @param {{title: string, items?: string[], k?: string}} props */
export function SectionFlag({ title, items, k }) {
  const cx = useContext(ConfidenceCtx);
  const go = cx && cx.levels && cx.onFlag;
  return go ? <HeadFlag label={title} onFlag={function () { if (k) go(k, title, sectionCovers(k)); else go(null, title, { fields: factFields(items || []), items: items || [] }); }} /> : null;
}
