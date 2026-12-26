// One shape per kind of button on the route page and the area browser.
//
// A census (2026-10-01) found ~150 buttons across RouteDetail and DbAreaBrowser and no shared
// style beyond popupChrome's ✕ / Back: 19 solid-blue buttons in 8 paddings, 6 radii and 7 font
// sizes; 63 outlined ones spread just as wide; toggle chips at radius 14, 15, 16 and 20. Buttons
// sitting in ONE row disagreed — the four "Log an ascent" buttons on Overview were four sizes.
//
// The SHAPE is shared and the colour is not: amber "Saved", green "Logged" and blue "Find partners"
// carry meaning, so each site keeps its own background/colour/border and spreads one geometry:
//   BTN      — a boxed action (full-width or inline)
//   BTN_LG   — a big full-width tap target on a landing screen
//   BTN_SM   — a compact boxed action inside a row or a card header
//   BTN_LINK — an inline text action (no box; blue)
//   CHIP     — a toggle / filter chip; KEEP aria-pressed on the button (check:selected-state)
// BTN_PRIMARY / BTN_SECONDARY / btnChip are BTN / CHIP with the two everyday colourings filled in.
//
// Plain style objects, not a <Button> component, for popupChrome's reason: each call site keeps
// its own <button>, label and aria-label, which check:control-names, check:a11y-names and
// check:dialog-dismiss read from source. Override layout (width, margin, flex), never geometry.
//
// Colourings are functions of the palette because DbAreaBrowser is handed `C` as a prop and does
// not import core.
import { FONT_DISPLAY } from "./fonts.js";
/** @type {import("react").CSSProperties} */
export const BTN = { boxSizing: "border-box", padding: "8px 16px", borderRadius: 8, fontSize: 13, fontWeight: 700, lineHeight: 1.25, cursor: "pointer" };
// The area browser's landing stack (Route finder, View map, My objectives, All areas, Add a climb):
// a screen of big full-width tap targets, which used four paddings and three font sizes between them.
/** @type {import("react").CSSProperties} */
export const BTN_LG = { boxSizing: "border-box", padding: "12px 12px", minHeight: 44, borderRadius: 8, fontSize: 14, fontWeight: 800, lineHeight: 1.25, cursor: "pointer" };
/** @type {import("react").CSSProperties} */
export const BTN_SM ={ boxSizing: "border-box", padding: "8px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700, lineHeight: 1.25, cursor: "pointer" };
/** @type {import("react").CSSProperties} */
export const CHIP = { boxSizing: "border-box", padding: "8px 12px", borderRadius: 20, fontSize: 13, fontWeight: 700, lineHeight: 1.25, cursor: "pointer", whiteSpace: "nowrap" };

// THREE LOOKS, AND GREEN (owner 2026-11-04, desktop audit, "unify on desktop AND phone"): one screen
// mixed six — solid green Accept, grey Decline, an amber-outlined "Show 1 more request", a green-
// outlined "Form crew", a blue-outlined "+ Invite to crew", a white-tinted Settings beside a navy Edit.
//   BTN_PRIMARY   — THE action of a card or screen: the app's navy (Edit profile, Explore climbs, Quick
//                   log already wear it), not the bright actionSolid this token first named and nothing used
//   BTN_SECONDARY — every other boxed action: bordered, on the surface, in plain text colour
//   BTN_LINK      — "Show more", "See all": text, no box
//   BTN_GO        — green, ONLY for saying yes to a person or recording a climb (Accept, Log the climb)
// The ✕ and ← Back are not in this set: they are popupChrome's, by the owner's own choice (48px,
// blue edge, 2026-10-21 / 2026-10-24).
export const BTN_PRIMARY = C => ({ ...BTN, border: "1px solid " + C.blueDim, background: C.blueBg, color: C.onSolid });
export const BTN_SECONDARY = C => ({ ...BTN, border: "1px solid " + C.border, background: C.surface, color: C.text });
export const BTN_GO = C => ({ ...BTN, border: "1px solid " + C.green, background: C.green, color: C.onBright });
// THE SOLID ACTION FILL, IN ONE PLACE (visual guide, 2026-11-24). ~130 buttons across ~90 files each
// wrote `background: C.actionSolid` inline, so the guide's primary-button look (the solid fill on a
// 2px LEDGE of a darker orange, a pressed key rather than a flat tile) had nowhere to live.
//   SOLID_FILL(C)   - spread in place of `background: C.actionSolid` on a button that is always solid.
//                     Only the fill and the ledge: the site keeps its own geometry, text colour and border.
//   SOLID_LEDGE(C)  - the ledge alone, for a button that is solid only while it can act:
//                     `background: ok ? C.actionSolid : C.surface, boxShadow: ok ? SOLID_LEDGE(C) : "none"`.
// Not for a TOGGLE that happens to fill with this colour when on (a picked day, a map mode): a ledge
// says "press me", and a selected state is not an action.
/** @param {{ actionEdge: string }} C */
export const SOLID_LEDGE = C => "0 2px 0 " + C.actionEdge;
/** @param {{ actionSolid: string, actionEdge: string }} C @returns {import("react").CSSProperties} */
export const SOLID_FILL = C => ({ background: C.actionSolid, boxShadow: SOLID_LEDGE(C) });
// A bare text control's TOUCH box, spread LAST over its own style (it sets padding and margin). The
// padding is what a finger can hit; the equal negative margin hands the space back, so nothing
// around it moves. For a link or a text button with no box of its own (a background or border
// would grow with it), sitting inline or in a flex row; a block in normal flow would collapse the
// negative margin into its neighbours' instead. Owner note 2026-10-28, "Some clicks links are small":
// sign-in's "Forgot password?" was 15px tall, its legal links 13px.
/** @type {import("react").CSSProperties} */
export const TEXT_TAP = { padding: "12px 8px", margin: "-12px -8px" };
/** @type {import("react").CSSProperties} */
export const TEXT_TAP_INLINE = { padding: "4px 2px", margin: "-4px -2px" };
export const BTN_LINK = C =>({ padding: "4px 0", border: "none", background: "none", color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer" });
// THE SET THE OWNER APPROVED FROM A MOCKUP (2026-12-25: "we need the buttons but it doesn't look clean. make it on
// brand"; three busy screens mixed about ten looks and five corner sizes). Every action stays; a screen or card has ONE
// solid button and the rest step back:
//   BTN_MAIN   - the one thing to do next: the solid orange on its ledge. This REPLACES navy BTN_PRIMARY as the main
//                button (owner's 2026-11-04 choice, superseded); move a screen over when it is restyled, never blind.
//   BTN_QUIET  - every other boxed action: a thin outline on nothing, in plain text colour
//   BTN_GOES   - anything that only takes you somewhere (Profile, Crew, Edit, View profile): blue text, no box
//   BTN_GO     - green, as before: only for yes to a person or recording a climb; the no beside it is BTN_QUIET
// All are at least 44px tall, the phone's touch target.
/** @param {{ actionSolid: string, actionEdge: string, onSolid: string }} C @returns {import("react").CSSProperties} */
export const BTN_MAIN = C => ({ ...BTN, minHeight: 44, border: "none", ...SOLID_FILL(C), color: C.onSolid });
/** @param {{ border: string, text: string }} C @returns {import("react").CSSProperties} */
export const BTN_QUIET = C => ({ ...BTN, minHeight: 44, border: "1px solid " + C.border, background: "transparent", color: C.text, fontWeight: 600 });
/** @param {{ blue: string }} C @returns {import("react").CSSProperties} */
export const BTN_GOES = C => ({ ...BTN_LINK(C), fontSize: 13, minHeight: 44, padding: "0 8px" });
// A SWITCH BETWEEN VIEWS of one screen (Crews: Mine / Find; Groups: Your groups / Events / Discover) is WORDS in the
// display face with an orange underline under the one showing (owner 2026-12-25, approved from a mockup; the same look
// as the country words over the Climbs state list). It was a row of navy boxes above more boxes. Keep aria-current on
// the button: check:selected-state reads it. 24px since 2026-12-25 (owner: "make the mine and find text larger on
// crews ... consistent for all similar text"); StatePicker's country words carry the same size, keep the two in step.
/** @param {{ brand: string, text: string, textMuted: string }} C @param {boolean} on @returns {import("react").CSSProperties} */
export const VIEW_TAB = (C, on) => ({ flexShrink: 0, minHeight: 44, padding: "0 2px", background: "none", border: "none", borderBottom: "2px solid " + (on ? C.brand : "transparent"), borderRadius: 0, color: on ? C.text : C.textMuted, fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 600, letterSpacing: 0.7, textTransform: "uppercase", whiteSpace: "nowrap", cursor: "pointer" });
export const btnChip = (C, on) => ({ ...CHIP, border: "1px solid " + (on ? C.blueDim : C.border), background: on ? C.blueBg : C.surface, color: on ? C.onSolid : C.textSub });
// A text field. Seven sheets each kept an identical copy and two drifted (10px/12px at radius 10,
// 8px/10px at radius 8). No fontSize: index.html forces 16px on every field so iOS never zooms in.
/** @param {{ field: string, surface: string, text: string }} C @returns {import("react").CSSProperties} */
export const INPUT = C => ({ width: "100%", boxSizing: "border-box", padding: "8px 12px", minHeight: 44, borderRadius: 8, border: "1px solid " + C.field, background: C.surface, color: C.text, lineHeight: 1.5, fontFamily: "inherit" });
