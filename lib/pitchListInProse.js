// A PITCH-BY-PITCH LIST BELONGS IN THE ROUTE BREAKDOWN, NOT IN THE DESCRIPTION (owner, 2026-12-25, Pervertical
// Sanctuary: "The description has a pitch by pitch breakdown there. We need to move that to the route breakdown
// section ... Make that standing rule."). 936 routes held one in `overview` or `description`; 912 were moved
// (scripts/oneoff/move-pitch-lists-out-of-descriptions-2026-12-25.mjs, audits/pitch-lists-out-of-descriptions/).
// The `beta` text follows the same rule since the same day (20 routes, audits/pitch-lists-out-of-descriptions/beta/).
//
// True when the text holds numbered pitch entries for BOTH pitch 1 and pitch 2: "P1: ...", "P2 (5.9) ...",
// "Pitch 1. ...". A sentence that only mentions a pitch ("the crux is on pitch 3", "P1 and P2 link") is not a
// list, so a marker must be followed by list punctuation, and one entry alone is not flagged.
const MARK = /(?:^|[\s(.;])(?:P|Pitch\s*)(\d{1,2})\s*(?:[:.\-–)(]|\s+\()/gi;
export function hasPitchList(text) {
  if (typeof text !== "string" || text.length < 20) return false;
  const seen = new Set();
  let m;
  MARK.lastIndex = 0;
  while ((m = MARK.exec(text))) seen.add(+m[1]);
  return seen.has(1) && seen.has(2);
}
