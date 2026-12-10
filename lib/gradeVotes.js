// GRADE VOTES (theCrag audit item 2, owner-approved 2026-12-02; migration 0661). A climber's log can
// name the grade they think the climb is; route_stats counts the votes, ONE per climber, and this
// file decides what the page says about them. Pure — no React, no database, no app core — so
// `npm run check:grade-votes` replays every rule here on sample counts.
//
// The book grade (routes.grade) is NEVER changed by a vote. Guidebooks are the source of truth and
// a grade changes only through agreed corrections; this is a second opinion printed beside it.

// The middle vote is stated only from this many votes. Fewer is one friend group's opinion.
export const GRADE_VOTE_MIN = 5;

// The disciplines whose grade is a technical ladder a climber can place a climb on. Mountaineering,
// scrambling and hiking carry a class or a snow word, where a "vote" would only argue about the
// class; they get no vote.
export const GRADE_VOTE_DISCS = ["sport", "trad", "toprope", "aid", "bouldering", "ice", "mixed", "alpine"];

// The ladder a route's votes are placed on: the log form's own grade scale for its discipline, or
// null when the discipline takes no vote. `scales` is ADDR_GRADES from ClimbMatchCore.jsx, passed
// in so this file stays pure; `yds` is the fallback YDS ladder (top rope has no key of its own).
export function gradeVoteScale(disc, scales, yds) {
  if (GRADE_VOTE_DISCS.indexOf(disc) < 0) return null;
  const s = (scales && scales[disc]) || yds;
  return Array.isArray(s) && s.length ? s : null;
}

// A vote as it may be written: a rung of the route's own ladder, or nothing. Anything else (a grade
// from another scale, a typed string) is dropped rather than stored, so every stored vote can be
// placed on the ladder that counts it.
export function cleanGradeVote(v, scale) {
  const g = typeof v === "string" ? v.trim() : "";
  return g && Array.isArray(scale) && scale.indexOf(g) >= 0 ? g : null;
}

// route_stats' `grade_votes` ({ "5.10b": 3, "5.10a": 2 }) as the page states it:
//   rows   — every voted grade on the ladder, easiest first, with its count;
//   n      — the votes counted (a grade the ladder does not hold is left out, and said so: `other`);
//   middle — the middle vote by the ladder's order, only from GRADE_VOTE_MIN votes, else null.
// With an even count the LOWER of the two middle votes is stated: the page claims no more than
// half the voters said it.
export function gradeVoteSummary(counts, scale) {
  const out = { rows: [], n: 0, other: 0, middle: null };
  if (!counts || typeof counts !== "object" || !Array.isArray(scale)) return out;
  for (const [g, c] of Object.entries(counts)) {
    const k = Math.floor(Number(c));
    if (!(k > 0)) continue;
    const i = scale.indexOf(g);
    if (i < 0) { out.other += k; continue; }
    out.rows.push([g, k, i]);
  }
  out.rows.sort((a, b) => a[2] - b[2]);
  out.rows = out.rows.map(([g, k]) => [g, k]);
  out.n = out.rows.reduce((a, r) => a + r[1], 0);
  if (out.n >= GRADE_VOTE_MIN) {
    const want = Math.ceil(out.n / 2);
    let seen = 0;
    for (const [g, k] of out.rows) { seen += k; if (seen >= want) { out.middle = g; break; } }
  }
  return out;
}
