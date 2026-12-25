import { MONTHS_SHORT } from "./months.js";
// When a route's road and access claims were last read against a primary source.
//
// The routes table carried 94 columns and not one was a date, which is the root of the
// expiring-closures class rather than a detail of it: audit:expiring-closures' standing instruction
// is "date it or drop the claim", and there was nowhere to put the date. 0172 adds
// routes.access_checked_at; this is the reader.
//
// A PURE FUNCTION, EXPORTED, because that is the only shape a guard can execute both branches of.
// check:topo-outage-copy records why: a value read off a hook INSIDE the component under test is
// unreachable to renderToStaticMarkup, so every provably-tested sibling takes its input as a prop or
// as an argument. This takes the route.

const MONTHS = MONTHS_SHORT;

/* Formatted by hand rather than through toLocaleDateString, deliberately. The locale version emits
   a different string per machine, which would make any assertion about this line pass on the
   author's box and fail in CI — and the app already carries a DLOCALE global that a signed-in user
   can change. A date on screen has one job here and it is to be comparable. */
export function accessCheckedDate(iso) {
  if (iso == null) return null;
  const d = iso instanceof Date ? iso : new Date(iso);
  if (isNaN(d.getTime())) return null;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/* The line rendered under the road rows in GETTING THERE.
 *
 * NULL RENDERS NOTHING, AND THAT IS A DECISION RATHER THAN AN OVERSIGHT. The tempting alternative
 * is to say "age not recorded" on every undated row, which is more informative and would appear on
 * roughly 1,000 WA routes at once — a catalog-wide change to what every road block says, which is a
 * product call and not this change's to make. Showing a date where one exists is additive; the
 * undated rows read exactly as they do today.
 *
 * IT STATES THE DATE AND STOPS. No "recently checked", no staleness verdict, no "worth re-checking"
 * past some threshold — that would be the app adding a judgement on top of the one fact it has, and
 * the threshold would be invented. The whole value of this column is that a reader can judge the age
 * themselves, which is what "date it or drop the claim" asks for.
 *
 * "Checked", never "verified": a Forest Service alert read on a Tuesday can be superseded on the
 * Wednesday. The column records the reading, not a guarantee about the world.
 */
export function accessCheckedLine(route) {
  const when = accessCheckedDate(route && route.accessCheckedAt);
  return when ? `Road and access last checked on ${when}.` : null;
}

/** Does the road block hold a row GETTING THERE prints? (`walkMi` alone, or a blank string, prints nothing.)
 * @param {any} road */
export function roadHasRows(road) {
  return !!road && [road.name, road.driveNote, road.status, road.seasonalGate].some((v) => v != null && String(v).trim() !== "");
}

const MON = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MON_RE = "(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?";
const THROUGH_RE = new RegExp("(\\bran )?\\bthrough (?:at least )?(?:" + MON_RE + " (\\d{1,2}),? (20\\d\\d)|(\\d{1,2}) " + MON_RE + ",? (20\\d\\d))", "gi");

/* A CLOSURE WHOSE OWN END DATE HAS PASSED. These fields are written once, and on 2026-12-25 some 60 Washington pages
   still said "Closed right now … through 31 October 2026": two of those fire orders had been renewed over a smaller
   area, one had ended, and nothing on the page said its date was behind it. This claims neither: only that the date
   has gone by and the closure needs checking. "ran through <date>" is history already told as history, so it is quiet.
   `now` is a parameter so a guard can run both sides of the date. */
/** @param {unknown[]} texts @param {number} [now] @returns {string | null} */
export function lapsedClosureLine(texts, now = Date.now()) {
  for (const t of texts || []) {
    if (typeof t !== "string") continue;
    for (const m of t.matchAll(THROUGH_RE)) {
      if (m[1]) continue;
      const mon = MON.indexOf(String(m[2] || m[6]).slice(0, 3).toLowerCase()), day = Number(m[3] || m[5]), yr = Number(m[4] || m[7]);
      // Two days on: the whole last day has gone by in every time zone.
      if (Date.UTC(yr, mon, day + 2) <= now) return "An end date given here has passed. Check whether the closure was renewed or lifted before you go.";
    }
  }
  return null;
}
