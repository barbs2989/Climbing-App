// One look for every popup's way out.
//
// The app's ~65 overlays each drew their own close and back buttons, and it showed: a bare
// muted "×" at 22px with no visible hit area in one sheet, a 36px square "✕" in the next, a
// 32px circle, a 34px square, a bordered card at 16px; and back buttons that were a blue text
// link with zero padding in one place and a bordered pill at 13, 15, 16 or 17px elsewhere,
// spelled "← Back" or "‹ Back". Reported as "sloppy" and "not consistent with popups".
//
// These tokens are that one look. Close and Back share a HEIGHT, border and fill, so a header
// holding either (or both) lines up the same way in every popup. The fill is translucent white
// rather than a palette colour so the control lifts off whichever surface the popup uses
// (C.bg, C.surface or C.card) by the same amount.
//
// Plain style objects, not components, on purpose: each popup keeps its own <button> with its
// own aria-label and its visible "✕" / "← Back" label, which is what check:dialog-dismiss,
// check:a11y-names and check:control-names read. A wrapper component would hide the label from
// all three. No imports, so AuthModal — which carries its own palette and does not import
// core — can use them too.
// 2026-09-25, "make it clear to see and easy to press": 38px -> 44px (the smallest tap target
// iOS and Android both recommend), and the edge and fill roughly doubled so the control reads as a
// button at a glance on every surface rather than a faint ring. The same tokens now style EVERY
// back button in the app, not just popups' — in-page back (route page, area browser, chat,
// onboarding) included — so there is exactly one Back and one ✕ to learn.
// 2026-10-21, "the x out of the view button ... is quite small right now" (a climber's profile,
// "same for other pages"): 44px -> 48px, the touch target Material recommends (44 is Apple's floor,
// not a comfortable size), the glyph 19 -> 23px and the edge 1.5 -> 2px, so the way out is the
// first thing a thumb finds. Back grows to the same 48px so a header holding both still lines up.
// 2026-10-24, "I like the blue border on the edit box on viewing your climbing resume ... Add that to
// all back buttons and x out buttons": the edge is now the résumé's Edit-button blue (C.blue — written
// out, since this file imports nothing). It is also the stronger edge: #62aee8 on C.bg measures ~5.5:1,
// against ~3:1 for the old 34% white ring, so the way out clears WCAG's 3:1 non-text floor on every
// surface. The photo variants and the remove ✕ (the same family, so it keeps reading as one) take it
// too; the fill and the white glyph stay, so the control still lifts off whichever surface it sits on.
// POP_CHIP_X keeps the white ring: it is an 18px mark inside a chip that is often itself drawn blue
// when selected, where a blue ring would vanish.
const BLUE_EDGE = "2px solid #62aee8";
const EDGE = "2px solid rgba(255,255,255,0.34)";
const FILL = "rgba(255,255,255,0.14)";
// The padding of a full-screen map's layer: 12px, and clear of the notch, the home bar and a phone held sideways (the
// page is viewport-fit=cover). A flat 12px put the title row and its ✕ under the phone's status bar.
export const FULL_PAD = "calc(env(safe-area-inset-top) + 12px) calc(env(safe-area-inset-right) + 12px) calc(env(safe-area-inset-bottom) + 12px) calc(env(safe-area-inset-left) + 12px)";
const INK = "#ffffff";

// The ✕ in a popup's header. COMPACT, Back's height (owner 2026-11-04: "the x button is also still
// too large ie chats", on phone and desktop; it had grown 44 -> 48px with a 23px glyph in #2602).
// A touch just outside it still lands on it: lib/tapSlop.js.
/** @type {import("react").CSSProperties} */
export const POP_CLOSE = { flexShrink: 0, boxSizing: "border-box", width: 36, height: 36, borderRadius: 18, border: BLUE_EDGE, background: FILL, color: INK, fontSize: 18, fontWeight: 800, lineHeight: 1, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };

// The same ✕ drawn over a photo, where a translucent-white fill would vanish into a bright sky.
/** @type {import("react").CSSProperties} */
export const POP_CLOSE_MEDIA = Object.assign({}, POP_CLOSE, { border: BLUE_EDGE, background: "rgba(0,0,0,0.6)", color: "#fff" });

// Back — in a popup's header and everywhere else in the app — POP_CLOSE's edge, fill and SIZE: the arrow
// alone in a 36px circle (owner 2026-12-16: "Some back buttons say back and some just have the arrow. I would
// like all of them to just be the arrow and no back text"; the phone's top-bar Back was already drawn this
// way, 2026-11-25). The words live on in each button's aria-label ("Back", "Back to crews"), which a screen
// reader speaks, title shows on hover, and lib/dialogA11y.js reads to find the way back. Before that it was a
// compact pill reading "← Back" (owner 2026-11-04: "the back button is way too large"). A touch just outside it
// still lands on it: lib/tapSlop.js.
/** @type {import("react").CSSProperties} */
export const POP_BACK = { flexShrink: 0, boxSizing: "border-box", width: 36, height: 36, borderRadius: 18, border: BLUE_EDGE, background: FILL, color: INK, fontSize: 19, fontWeight: 700, lineHeight: 1, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };

// The same Back drawn over a photo (the route page's hero), for the reason POP_CLOSE_MEDIA exists.
/** @type {import("react").CSSProperties} */
export const POP_BACK_MEDIA = Object.assign({}, POP_BACK, { border: BLUE_EDGE, background: "rgba(0,0,0,0.6)" });

// The ✕ that REMOVES one item — a tag, a day, a photo, a list entry — as opposed to
// closing something. Asked for 2026-09-25 right after the close/back pass: these had been drawn 21
// ways, 18px to 36px, most a bare muted glyph with no visible edge and a hit area no bigger than the
// glyph. Smaller than POP_CLOSE on purpose, since it sits inside rows and chips, but the same edge
// and fill so it reads as the same family.
// 2026-11-14, "saved areas x button is way too large, find others where the x button is too large":
// 32px with a 2px ring and a 14px glyph read nearly as big as a popup's own ✕ (36px) on a one-line row,
// and three screens had already hand-shrunk it to 24-26px. Now 24px (WCAG 2.5.8's floor), a 1.5px ring
// and an 11px glyph; lib/tapSlop.js still gives it a 44px touch area. POP_X_SMALL is that size on its
// own, for an in-card Dismiss ✕ that keeps POP_CLOSE's base (check:popup-chrome rule 1).
/** @type {import("react").CSSProperties} */
export const POP_X_SMALL = { width: 24, height: 24, borderRadius: 12, fontSize: 11, border: "1.5px solid #62aee8" };
/** @type {import("react").CSSProperties} */
export const POP_REMOVE = { flexShrink: 0, boxSizing: "border-box", width: 24, height: 24, borderRadius: 12, border: POP_X_SMALL.border, background: FILL, color: INK, fontSize: 11, fontWeight: 800, lineHeight: 1, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };

// The same remove ✕ on the corner of a photo thumbnail, where a translucent-white fill would vanish.
/** @type {import("react").CSSProperties} */
export const POP_REMOVE_MEDIA = Object.assign({}, POP_REMOVE, { background: "rgba(0,0,0,0.7)" });

// The ✕ drawn INSIDE a chip that is itself the button (a Climbs filter chip, a picked route in a
// list): it marks "tap to remove" but is not a control of its own, so it is aria-hidden and has no
// handler — the chip's own label names the action. Was a bare 70%-opacity glyph (a "×" in one place,
// a "✕" in the others); now a small ring in the same edge and fill as POP_REMOVE so it reads as the
// same remove mark. Sized for a ~30px chip, not a thumb — the whole chip is the tap target.
/** @type {import("react").CSSProperties} */
export const POP_CHIP_X = { flexShrink: 0, boxSizing: "border-box", width: 18, height: 18, borderRadius: 9, border: EDGE, background: FILL, color: INK, fontSize: 9, fontWeight: 800, lineHeight: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", marginRight: -3 };
