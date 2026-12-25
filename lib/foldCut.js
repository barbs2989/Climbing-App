// WHERE a long section is cut when it is folded (src/components/Capped.tsx).
//
// Owner note, 2026-12-24: "For trip plan, have the dropdown be right before the before you go part so the dropdown
// feels in a clean spot. Let's audit all dropdowns and find a clean spot." Every section used to be cut at a flat
// 400px, wherever that fell: through the middle of a card, a stat tile, or a line of text. The cut now lands BETWEEN
// things:
//   1. exactly above an element marked `data-fold-here`, when the section names its own spot (the trip plan does);
//   2. else between two blocks (cards, rows, paragraphs), the last gap at or above `show`, going inside a block only
//      when the gap above it would leave almost nothing on screen and the one below it would show too much;
//   3. else between two lines of one long paragraph;
//   4. else at `show`, as before (one tall picture has no gap to use).
// A gap right under a heading is not used: a heading with nothing under it reads as an empty section.

/** The least a folded section shows when it ends between two whole blocks, the least when it ends inside one, and the
 *  most it may show to reach the end of a block. */
const FOLD_MIN = 200, FOLD_MIN_IN = 280, FOLD_MAX = 500;
/** The fade drawn over the cut: none between whole blocks, a sliver where the card goes on below a whole line or row
 *  (a tall one dimmed the last thing worth reading), a tall one only where something really is cut through. */
const FADE_NONE = 0, FADE_GAP = 16, FADE_CUT = 64;

/** @param {Element} el  a short heading row, with no box of its own */
function isHeadingRow(el) {
  if (el.getBoundingClientRect().height > 60 || el.querySelector("[aria-expanded]") || el.matches("[aria-expanded]")) return false;
  return el.matches("h1,h2,h3,h4,[role=heading]") || !!el.querySelector("h1,h2,h3,h4,[role=heading]");
}

/** Drawn as a box (a border or a fill), so a cut inside it leaves the box open at the bottom.
 *  @param {Element} el */
function isBox(el) {
  const s = getComputedStyle(el);
  return parseFloat(s.borderTopWidth) > 0 || !/^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(s.backgroundColor);
}

/** The children that are laid out in the flow, top to bottom; [] when any two sit side by side.
 *  @param {Element} el */
function stackOf(el) {
  const kids = [...el.children].filter((k) => {
    const s = getComputedStyle(k);
    return s.position !== "absolute" && s.position !== "fixed" && !/^inline/.test(s.display) && k.getBoundingClientRect().height > 0;
  });
  for (let i = 1; i < kids.length; i++) if (kids[i].getBoundingClientRect().top < kids[i - 1].getBoundingClientRect().bottom - 1) return [];
  return kids;
}

/** How far down `inner` the fold cuts, in px, and the height of the fade over it.
 *  @param {HTMLElement} inner  the section's own box, never clipped itself
 *  @param {number} show        the height to aim for
 *  @returns {{at: number, fade: number}} */
export function foldCut(inner, show) {
  /* From the box that clips (inner's parent), whose top is above inner's own by any margin it holds in. */
  const top = (inner.parentElement || inner).getBoundingClientRect().top;
  const y = (/** @type {number} */ v) => Math.round(v - top);
  const mark = inner.querySelector("[data-fold-here]");
  if (mark) { const at = y(mark.getBoundingClientRect().top); if (at > 0) return { at, fade: FADE_NONE }; }
  let boxed = false;
  /** @type {Element} */
  let el = inner;
  for (let depth = 0; depth < 12; depth++) {
    const kids = stackOf(el);
    const i = kids.findIndex((k) => y(k.getBoundingClientRect().bottom) > show);
    if (i < 0) break;
    const k = kids[i], r = k.getBoundingClientRect();
    /* The gap ABOVE the block that crosses the line; one block higher if that would strand a heading. */
    let j = i;
    while (j > 0 && isHeadingRow(kids[j - 1])) j--;
    const above = j > 0 ? y(kids[j].getBoundingClientRect().top) : 0;
    if (above >= (boxed ? FOLD_MIN_IN : FOLD_MIN)) return { at: above, fade: boxed ? FADE_GAP : FADE_NONE };
    /* ...or the gap BELOW it, when it ends soon after the line and something follows. */
    if (i < kids.length - 1 && !isHeadingRow(k) && y(r.bottom) <= FOLD_MAX) return { at: y(kids[i + 1].getBoundingClientRect().top), fade: boxed ? FADE_GAP : FADE_NONE };
    if (isBox(k)) boxed = true;
    el = k;
  }
  /* One paragraph: whole lines only. */
  if (el !== inner && ![...el.children].some((k) => !/^inline/.test(getComputedStyle(k).display))) {
    const s = getComputedStyle(el), lh = parseFloat(s.lineHeight);
    const from = y(el.getBoundingClientRect().top) + (parseFloat(s.paddingTop) || 0) + (parseFloat(s.borderTopWidth) || 0);
    if (lh > 0 && show - from > lh) return { at: Math.round(from + Math.floor((show - from) / lh) * lh), fade: FADE_GAP };
  }
  return { at: show, fade: FADE_CUT };
}
