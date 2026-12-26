/* WHAT TRIP REPORTS KNOW THAT THE CLIMB'S PAGE DOES NOT (owner, 2026-12-25: "Is there any data or info that we can
   capture from trip reports that would feed into my admin page so that we can review and possibly add permanently
   to route sections?").

   A log already feeds the page LIVE: the camps parties slept at, the rappels they made, their rack notes, the
   hazards they met. All of that fades with the report. A LEAD is the other half: something climbers reported that
   the page's own permanent sections do not hold at all, offered to the owner on the Review desk's Worklist
   (review_worklist, audit "trip-reports") to check and write into the page in our own words. Nothing here writes
   to a climb.

   Rules, each one deliberate:
   - A lead is raised ONLY where the page is blank on that fact. Where the page says something and climbers say
     otherwise, that is a correction, and corrections already have a door (the edit sheet, the flag).
   - TYPED WORDS come only from a report its climber made public. A report kept to friends, a crew or the climber
     counts toward a number and hands over a fixed-choice answer (a rope length, a hazard chip); never a camp name
     it typed, never its write-up (the same line 0329 and 0508 draw for the route page).
   - TWO PARTIES, not two logs: partners who each log one day out are one party, so a count is the smaller of the
     distinct climbers and the distinct days.
   - The page's words are ours: a lead points at reports, it never carries a sentence to paste. */
import { isHazardTag, isRoadTag, missingFacts } from "../ClimbMatchCore.jsx";
import { campSites, campReportsOf } from "./camps.js";
import { itineraryShapeErrors } from "./itineraryShape.js";

/** How many separate parties must agree before a fixed-choice answer becomes a lead. */
export const LEAD_MIN_PARTIES = 2;
/** A write-up shorter than this says too little to rebuild a missing section from. */
export const LEAD_MIN_WRITEUP = 200;

const _has = (v) => v != null && (Array.isArray(v) ? v.length > 0 : String(v).trim() !== "");
const _pub = (a) => !!a && !a._anon && (a._vis == null || a._vis === "public");
/* the smaller of distinct climbers and distinct days; a report with no author counts as its own climber */
function parties(acts) {
  const who = new Set(), days = new Set();
  acts.forEach(function (a, i) { who.add(String(a._authorId || a._reporterKey || "?" + i)); days.add(String(a.date || "?" + i)); });
  return Math.min(who.size, days.size);
}
const newest = (acts) => acts.map((a) => String(a.date || "")).filter(Boolean).sort().pop() || "";
const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
function mode(xs) { const t = new Map(); xs.forEach((x) => t.set(x, (t.get(x) || 0) + 1)); return [...t.entries()].sort((a, b) => b[1] - a[1])[0]; }

/**
 * @param {Record<string, any>} route  the climb as the app reads it (dbRouteToCamel)
 * @param {Record<string, any>[]} activity  every report on it, in the route page's own shape (tripRowToActivity for a
 *   public one, anonRowToActivity for any other)
 * @returns {{key: string, title: string, detail: string}[]}
 */
export function reportLeads(route, activity) {
  if (!route || !route.id) return [];
  const acts = (activity || []).filter(Boolean);
  if (!acts.length) return [];
  const name = String(route.name || route.id);
  const leads = [];
  const add = (key, title, detail) => leads.push({ key, title: name + ": " + title, detail });
  const missing = missingFacts(route);

  /* 1. A CAMP parties named that the CAMPING & BIVY list does not have (public reports only: campReportsOf). */
  campReportsOf(campSites(route), acts).extra.forEach(function (c) {
    add("camp:" + String(c.name).trim().toLowerCase(), "camp “" + c.name + "” is not on the camp list",
      plural(c.n, "public trip report") + " named it as where the party slept" + (c.last ? " (newest " + c.last + ")" : "") +
      ". If it is a real site, find where it is and add it to CAMPING & BIVY; if it is another name for a camp already listed, Ignore.");
  });

  /* 2. RAPPELS where the page says nothing about the way down by rope. */
  const raps = acts.filter((a) => a.cond && Number(a.cond.rapCount) > 0);
  if (!_has(route.rappels) && parties(raps) >= LEAD_MIN_PARTIES) {
    const counts = raps.map((a) => Number(a.cond.rapCount));
    const lens = raps.map((a) => Number(a.cond.rapLongestM)).filter((n) => n > 0);
    const rope = mode(raps.map((a) => a.cond.rapRope).filter(Boolean));
    const m = mode(counts), lo = Math.min(...counts), hi = Math.max(...counts);
    add("rappels", "parties rappelled, and the page has no rappel text",
      plural(parties(raps), "party", "parties") + " reported rappels: most made " + m[0] + (lo !== hi ? " (from " + lo + " to " + hi + ")" : "") +
      (lens.length ? ", the longest " + Math.max(...lens) + " m" : "") + (rope ? ", most on “" + rope[0] + "”" : "") +
      ". Newest " + newest(raps) + ". Check it before it goes on the page, then write RAPPELS for one rope only.");
  }

  /* 3. A DAY-BY-DAY PLAN a climber logged where the page has none. */
  const hasPlan = !!(route.itinerary && Array.isArray(route.itinerary.days) && route.itinerary.days.length);
  const plans = acts.filter((a) => _pub(a) && a.itinerary && Array.isArray(a.itinerary.days) && a.itinerary.days.length);
  if (!hasPlan && plans.length) {
    const whole = plans.filter((a) => !itineraryShapeErrors(a.itinerary, { complete: true }).length);
    const best = (whole.length ? whole : plans).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0];
    add("plan", "a climber logged a day-by-day plan, and the page has no trip plan",
      plural(plans.length, "public trip report") + " carr" + (plans.length === 1 ? "ies" : "y") + " a day-by-day plan; the newest" + (best.date ? " (" + best.date + ")" : "") +
      " runs " + plural(best.itinerary.days.length, "day") + (whole.length ? " with every day titled and measured" : ", with gaps to fill") +
      ". Open the report on the climb's Reports tab and build the page's plan from it, day by day.");
  }

  /* 4. RACK NOTES where the page has no gear. */
  const gear = acts.filter((a) => _pub(a) && _has(a.gearBeta));
  if ((missing.includes("gear/rack") || missing.includes("gear")) && gear.length)
    add("gear", "climbers described what they carried, and the page has no gear",
      plural(gear.length, "public trip report") + " ha" + (gear.length === 1 ? "s" : "ve") + " gear notes (newest " + newest(gear) + "). Read them on the Reports tab and fill the page's gear in our own words.");

  /* 5. A HAZARD two parties ticked where the page lists none. */
  if (missing.includes("hazards")) {
    const by = new Map();
    acts.forEach(function (a) { [...new Set(a.condTags || [])].forEach(function (t) { if (isHazardTag(t) && !isRoadTag(t)) by.set(t, (by.get(t) || []).concat([a])); }); });
    by.forEach(function (list, tag) {
      if (parties(list) >= LEAD_MIN_PARTIES)
        add("hazard:" + tag.toLowerCase(), "“" + tag + "” reported by " + plural(parties(list), "party", "parties") + ", and the page lists no hazards",
          "Newest " + newest(list) + ". If this is how the climb usually is, and not one bad day, add it to the page's hazards.");
    });
  }

  /* 6. A WRITE-UP exists and the page is missing the approach or the descent. */
  const told = acts.filter((a) => _pub(a) && String(a.text || "").trim().length >= LEAD_MIN_WRITEUP);
  if (told.length) ["approach", "descent"].forEach(function (f) {
    if (missing.includes(f))
      add("writeup:" + f, "the page has no " + f + ", and climbers have written the climb up",
        plural(told.length, "public trip report") + " with a full write-up (newest " + newest(told) + "). Read what they say about the " + f + ", confirm it, and write the section in our own words.");
  });

  return leads;
}
