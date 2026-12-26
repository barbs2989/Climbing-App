/* WHICH KIND OF ICE OR MIXED CLIMB a route is — ONE test, read by the Conditions tab (lib/alpineConditions.js
   condKind) and by the route page's layout (ClimbMatchCore.jsx cragShaped), so the two can never disagree
   (owner, 2026-12-02: "waterfall ice and crag mixed get the crag page; alpine ice and alpine mixed keep the
   alpine page").

     "waterfall"  — a frozen flow climbed as a crag day: an explicit WI grade, not on a peak.
     "alpineice"  — ice or mixed that is a mountain day: an AI grade, snow in the grade, on a peak, a couloir,
                    a class/5.x-graded ice line with no WI grade, 4+ pitches / 820+ ft, or a commitment
                    grade of V or more.
     "cragmixed"  — single-day mixed at a crag (dry-tooling, short M lines).

   `disc` is catOf(route): the CATEGORY the route page gates on. No imports, so ClimbMatchCore can read it. */

/** Is the route's own area a PEAK? */
export function onPeak(route) { const a = route && route._dbArea; return !!(a && a.areaType === "peak"); }

/**
 * @param {any} route
 * @param {string} [disc] catOf(route); the stored discipline when absent
 * @returns {"waterfall" | "alpineice" | "cragmixed" | null} null for any other discipline
 */
export function iceKind(route, disc) {
  const d = String(disc || (route && route.discipline) || "").toLowerCase();
  if (d !== "ice" && d !== "mixed") return null;
  /* TWO READINGS OF THE GRADE COLUMNS. `gOwn` is `grade` and the ice grade: an MP ice row stores grade "5.7" beside
     ice_grade "WI4", and its WI grade must win. `g` adds the alpine and rock grade columns, the ones iceHeadline (lib/grade.js)
     also reads, but ONLY for an AI grade or snow: an AI grade stored in alpine_grade or rock_grade is alpine ice, as the
     headline says, while a commitment column's "III 5.7" must not turn a flow into a mountain line (second review of #4213). */
  const gOwn = [route && route.grade, route && (route.iceGrade || route.ice_grade)].filter(Boolean).map(String).join(" ");
  const g = [gOwn, route && (route.alpineGrade || route.alpine_grade), route && (route.rockGrade || route.rock_grade)].filter(Boolean).map(String).join(" ");
  const snowInGrade = /snow/i.test(g);
  /* A COULOIR IS NOT A FROZEN WATERFALL (audit 2026-12-02): Gannett's SE Couloir (grade "3rd") and Black Ice Couloir
     ("5.6") sit in areas filed as crags, so a 13,000 ft couloir got thaw history and a valley gust. An ice route
     NAMED a couloir, or graded by class or 5.x with no WI grade, is alpine ice. */
  const mountainIce = !/\bWI\s*\d/i.test(g) && (/\bcouloir\b/i.test(String((route && route.name) || "")) || /(\b[1-4](st|nd|rd|th)\b|\bclass\s*[1-4]\b|\b5\.\d)/i.test(gOwn)); // an explicit WI grade wins (in any column)
  /* A LONG LINE IS A MOUNTAIN DAY (2026-12-02): 4+ pitches or 820+ ft, on ice as on mixed. New York Gully (WI4 M5, five
     pitches up Snoqualmie Mountain's NW face, an area filed as a crag) read as a waterfall and lost its Plan tab. */
  const long = ((route && route.pitches) || 0) >= 4 || ((route && route.routeFt) || 0) >= 820;
  /* A GRADE V CLIMB IS NEVER A CRAG DAY (owner note, 2026-12-25). The Cassin Ridge stored "5.7" beside "WI4" with no length
     and no pitch count, in an area (Denali) filed as a crag, so every test above failed and 8,000 ft of Denali's south face
     got the frozen-waterfall card (Route length, Pitches, Aspect, Base elevation). The commitment grade is the one fact such
     a row does carry: V and up is a long day to several days, on ice as on mixed. Grade IV stays out: the catalog's IV
     waterfalls (Weeping Wall, Cannon's Black Dike) are full days at a crag. Only the bare numeral is read, so a
     commitment column holding "III 5.7" still decides nothing. */
  const bigWall = /^(V|VI|VII)[+-]?$/i.test(String((route && route.commitment) || "").trim());
  const alpineGrade = /\bAI\s*\d/i.test(g); // an AI grade is alpine ice on a mixed line too (Dreamweaver, "5.4" beside "AI2-")
  if (d === "ice") return (alpineGrade || snowInGrade || onPeak(route) || mountainIce || long || bigWall) ? "alpineice" : "waterfall";
  return (alpineGrade || snowInGrade || onPeak(route) || long || bigWall) ? "alpineice" : "cragmixed";
}

/** Does this ice or mixed route take the CRAG page (waterfall ice, crag mixed)? False for every other discipline. */
export function iceCragShaped(route, disc) { const k = iceKind(route, disc); return k === "waterfall" || k === "cragmixed"; }
