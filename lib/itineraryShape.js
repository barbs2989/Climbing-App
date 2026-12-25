// The ONE definition of what a route's `itinerary` (its Trip plan) may hold (owner, 2026-11-11:
// "text only plans convert day by day, make that a rule in the app when we do other routes and
// states").
//
// A trip plan is either NULL (no plan yet) or a STRUCTURED object:
//   { cal?, totalNote?, days: [{ n, title, objective?, note?, gainFt?, lossFt?, hours?, miles?,
//                                packLb?, schedule?: [{ time?, label, detail? }] }] }
// A prose STRING is not a plan: the page could only guess its days from "Day 1:" markers and could
// show no figures at all. 310 rows held one on 2026-11-11; all were converted, and migration 0409
// makes the database refuse a new one.
//
// Readers: scripts/pipeline/import-alpine.mjs (refuses a catalog pull that carries a bad plan),
// every scripts/oneoff/apply-trip-plans-*.mjs (refuses to write one), audit:itinerary-shape (the
// live table) and check:itinerary-shape (this file's own cases, and that those callers still call it).

const FIGURES = { gainFt: [0, 15000], lossFt: [0, 15000], miles: [0, 40], packLb: [0, 80] };
const HOURS_RANGE = /^\d{1,2}(\.\d)?\s*[-–]\s*\d{1,2}(\.\d)?$/;

/**
 * Every way `it` breaks the trip-plan shape, as short sentences; [] when it is fine.
 * Without options this is the SHAPE every stored plan must have (and migration 0409's check).
 * `opts.complete` is the bar a NEW or CONVERTED plan must clear: every day titled (<= 60 chars) and
 * carrying at least one of hours / miles / gainFt (a stored plan may still have gap days, which the
 * page shows as gaps).
 */
export function itineraryShapeErrors(it, opts) {
  return [...planErrors(it, opts), ...versionErrors(it)];
}

// The OTHER WAYS parties split the same climb (owner note, 2026-12-24: "itineraries with real versions"):
//   versions?: [{ name, totalNote?, days: [ … ] }]
// Every version is new, so each clears the COMPLETE bar. It is a plan somebody really follows (researched
// from published schedules), never the main plan with its hours multiplied. No version holds versions.
function versionErrors(it) {
  if (it == null || typeof it !== "object" || it.versions === undefined) return [];
  if (!Array.isArray(it.versions) || !it.versions.length) return ["versions is not a list of plans"];
  const out = [], seen = new Set();
  it.versions.forEach((v, i) => {
    const at = "version " + (i + 1) + ": ";
    if (!v || typeof v !== "object" || Array.isArray(v)) { out.push(at + "not an object"); return; }
    if (typeof v.name !== "string" || !v.name.trim()) out.push(at + "no name");
    else if (v.name.length > 40) out.push(at + "name over 40 characters");
    else if (seen.has(v.name)) out.push(at + "same name as another version");
    seen.add(v.name);
    if (v.versions !== undefined) out.push(at + "holds versions of its own");
    out.push(...planErrors(v, { complete: true }).map((e) => at + e));
  });
  return out;
}

function planErrors(it, opts) {
  const complete = !!(opts && opts.complete);
  if (it == null) return [];
  if (typeof it === "string") return ["text-only trip plan: write { days: [ … ] }, one object per day, not prose"];
  if (typeof it !== "object" || Array.isArray(it)) return ["trip plan is a " + (Array.isArray(it) ? "list" : typeof it) + ", not an object"];
  const out = [];
  if (!Array.isArray(it.days) || !it.days.length) out.push("trip plan has no days");
  for (const k of ["cal", "totalNote"]) if (it[k] != null && typeof it[k] !== "string") out.push(k + " is not text");
  (Array.isArray(it.days) ? it.days : []).forEach((d, i) => {
    const at = "day " + (i + 1) + ": ";
    if (!d || typeof d !== "object" || Array.isArray(d)) { out.push(at + "not an object"); return; }
    // SHAPE (every stored plan): a title, when present, is text. COMPLETE (a new or converted plan):
    // a title, and one that fits the day card's header. 11 stored plans carry a longer title that wraps
    // fine, and Bacon Peak's three days have none; neither is prose, so neither fails the stored rule.
    if (d.title != null && typeof d.title !== "string") out.push(at + "title is not text");
    if (complete && (typeof d.title !== "string" || !d.title.trim())) out.push(at + "no title");
    else if (complete && d.title.length > 60) out.push(at + "title over 60 characters");
    for (const [k, [lo, hi]] of Object.entries(FIGURES)) {
      const v = d[k];
      if (v != null && !(typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi)) out.push(at + k + " is not a number from " + lo + " to " + hi);
    }
    const h = d.hours;
    if (h != null && !((typeof h === "number" && h >= 0 && h <= 24) || (typeof h === "string" && HOURS_RANGE.test(h.trim())))) out.push(at + "hours is not a number (0-24) or a range like \"8-9\"");
    if (d.schedule != null && (!Array.isArray(d.schedule) || d.schedule.some((s) => !s || typeof s.label !== "string" || !s.label))) out.push(at + "schedule entries need a label");
    if (complete && ![d.hours, d.miles, d.gainFt].some((v) => v != null && v !== "")) out.push(at + "has no hours, miles or gain");
  });
  return out;
}

/**
 * A climber's edited plan with the parts of the stored one the edit sheet has no box for. An approved edit is
 * shown INSTEAD of the stored plan, so whatever it does not carry disappears from the page (2026-12-25: the
 * summary and the "Before you go" note did). The summary usually says how many days the trip takes, so it is
 * kept only while the edit has the same number of days.
 * @param {{ days: unknown[], cal?: string, totalNote?: string }} edit
 * @param {unknown} stored
 */
export function withStoredPlanParts(edit, stored) {
  const it = /** @type {any} */ (stored);
  if (!it || typeof it !== "object" || !Array.isArray(it.days)) return edit;
  return {
    ...edit,
    ...(it.cal && !edit.cal ? { cal: it.cal } : {}),
    ...(it.totalNote && !edit.totalNote && edit.days.length === it.days.length ? { totalNote: it.totalNote } : {}),
    ...(it.versions ? { versions: it.versions } : {}),
  };
}
