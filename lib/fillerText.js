// FILLER IS NOT AN APPROACH OR A DESCENT (owner note 2026-12-25: "when we don't have data or information on routes, we
// still need to show the sections so users can add the missing info").
//
// A bulk import wrote one stock sentence into `approach` and `descent_text` on tens of thousands of crag climbs:
// "Use established local access to <crag>; verify current trail and road conditions.", "Use established anchors or
// descent paths; verify hardware and rope length before lowering or rappelling." They say nothing about THIS climb
// (docs/codebase/section-rules.md, rule 3), yet they counted as the section being filled: the page drew them where
// its *Add the approach* prompt belongs, and a single-pitch climb that stored one drew a DESCENT section its
// neighbours do not have. Measured on the nightly snapshot, 2026-12-25: 5,700 approach and 12,600 descent rows.
//
// `dbRouteToCamel` (lib/db-route-row.js) reads a stock sentence as nothing on file, so every climb of one kind draws
// the same sections and an empty one asks for the missing fact. The rows themselves are untouched: clearing them is
// the section-rules roadmap's step 1. Every pattern matches the WHOLE string, so a sentence that goes on to say
// something real ("...then follow the cairns left of the gully") is kept.

const one = (s) => String(s == null ? "" : s).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();

const APPROACH = [
  /^use (the )?established (local )?access( trails?)?( to [^.;]+)?(;| and) (verify|check|confirm) current [^.]*\.?$/i,
  /^start from [^.]+? and follow (the )?established access to [^.]+\.?$/i,
  /^follow (the )?established (local )?access( to [^.;]+)?\.?$/i,
];
// Stock clauses a templated descent is built from; a string made ONLY of these is filler.
const DESCENT = [
  /^use (the route's |the )?(established|route-specific) (anchors or descent paths|descent)[;.] ?(verify|check|confirm) [^.]*\.?( plan multi-pitch descents in advance\.?)?$/i,
  /^(boulder )?downclimb only where secure; [^.]*(pads?|spotters?|landing)[^.]*\.?( clear pads of gaps and hazards\.?)?$/i,
  /^plan a route-specific (multi-pitch )?descent; (verify|check|confirm) [^.]*\.?$/i,
  /^confirm [^.;]*(descent|anchor)[^.;]* on site; (verify|check) rope (length|reach)[^.]*\.?$/i,
  /^lower or rappel from established anchors after checking anchor condition and ensuring the rope reaches the ground; verify descent details for multi-pitch lines\.?$/i,
];

/** Is this stored approach text a stock sentence that describes no walk? */
export function isFillerApproach(text) { const t = one(text); return !!t && APPROACH.some((re) => re.test(t)); }
/** Is this stored descent text a stock sentence that describes no way down? */
export function isFillerDescent(text) { const t = one(text); return !!t && DESCENT.some((re) => re.test(t)); }
/** The same paragraph, give or take case, spacing and punctuation: a climb's approach that only repeats its crag's walk-in. */
export function sameProse(a, b) { const n = (s) => one(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); const x = n(a); return !!x && x === n(b); }
