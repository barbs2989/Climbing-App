// Per-field confidence on the route page (0307–0309): the level a climber SEES, and the one
// control that is always available — flag it.
//
//   ConfidenceCtx  — provided by App around RouteDetail: { levels: {formKey: "high"|"medium"|"low"},
//                    routeId, onFlag(formKey, label) }. Null everywhere else, so the heading
//                    components in core render nothing extra outside a route page.
//   HEAD_KEYS      — section heading text → the contribute-form key whose level the heading shows.
//                    The headings come from many components (SL, CardHead, Capped titles), so the
//                    map is by TEXT, which is the one thing they share.
//   WaitingMark    — "Your edit is waiting", shown to the SENDER alone beside the heading of a field they
//                    have an edit waiting on (ctx.waiting, from the route's own _pendingEdits). The page's
//                    value does not change; the mark opens the edit sheet at that field, where the edit can
//                    be taken back or replaced (0611).
//   ConfChip       — the level, and a ⚑ Flag button. High = "locked": since 0641 the edit pencil for
//                    that field opens the edit sheet at its row, which takes a correction with a reason;
//                    only name, discipline and rock style go straight to the flag sheet (openFix).
//
// The wording is deliberately about how SURE the page is, never where a value came from:
// check:no-sources forbids source / provenance / attribution on screen, and the earlier
// per-section origin pill was removed on purpose (docs/guards/route-page.md).
import { createContext } from "react";
import { C } from "../ClimbMatchCore.jsx";

/** @type {import("react").Context<{ levels?: Record<string, string>, routeId?: unknown, onFlag?: ((key: string, label: unknown) => void) | null, waiting?: Record<string, boolean> | null, onWaiting?: ((key: string) => void) | null } | null>} */
export const ConfidenceCtx = createContext(null);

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
  return <button data-edit-waiting="" onClick={function (e) { e.stopPropagation(); onOpen(); }} aria-label={"Your edit to " + name + " is waiting for review. Open it"} style={{ flexShrink: 0, marginLeft: 6, background: C.amberBg, border: "1px solid " + C.amber + "66", color: C.text, borderRadius: 8, fontFamily: "inherit", fontSize: 11, fontWeight: 700, lineHeight: 1.4, padding: "1px 8px", minHeight: 24, boxSizing: "border-box", display: "inline-flex", alignItems: "center", cursor: "pointer", whiteSpace: "nowrap", pointerEvents: "auto", textTransform: "none", letterSpacing: 0 }}>{"Your edit is waiting"}</button>;
}

/** @param {{level?: string, label?: unknown, onFlag?: unknown, compact?: boolean}} props */
export function ConfChip({ level, label, onFlag, compact }) {
  if (!level && !onFlag) return null;
  const [col, bg, bd] = levelColors(level || "low");
  const name = (label || "this detail").toString().replace(/\s+/g, " ").trim();
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0, marginLeft: compact ? 4 : 6 }}>
    {level ? <span title={LEVEL_HELP[level]} aria-label={name + ": " + LEVEL_LABEL[level] + " confidence" + (level === "high" ? ", locked" : "")} style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: col, background: bg, border: "1px solid " + bd, borderRadius: 8, padding: "1px 8px", lineHeight: 1.6, whiteSpace: "nowrap" }}>{LEVEL_LABEL[level] + (level === "high" ? " · locked" : "")}</span> : null}
    {onFlag ? <button onClick={function (e) { e.stopPropagation(); onFlag(); }} title={"Flag " + name + " as wrong"} aria-label={"Flag " + name + " as wrong"} style={{ background: "transparent", border: "1px solid " + C.border, color: C.textSub, borderRadius: 8, fontSize: 11, lineHeight: 1.4, padding: "1px 8px", minHeight: 24, minWidth: 24, boxSizing: "border-box", display: "inline-flex", alignItems: "center", cursor: "pointer", whiteSpace: "nowrap", pointerEvents: "auto" /* 24px: WCAG 2.5.8 target size (axe target-size) */ }}>{"Flag"}</button> : null}
  </span>;
}

