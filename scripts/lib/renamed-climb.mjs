// Is a "new" climb on a wall really one of ours under its old name?
//
// 2026-12-25: about 2,100 climbs were in the catalog twice. Mountain Project had renamed them (often to drop an
// offensive name) between our first load and the later imports, both importers matched a wall's climbs by NAME, and
// the database refuses only a repeated name (0216). So the renamed climb came in again beside the old row.
// The sign that was there to read: a climb of ours on that wall that MP no longer lists, at the same grade.
// A hit is a reason to HOLD the new climb for a person to read, never proof.

import { readFileSync } from "node:fs";

const RANK = (g) => {
  const s = String(g || ""), y = /5\.(\d+)/.exec(s), v = /V-?(easy|B|\d+)/i.exec(s), i = /(WI|AI|M|A|C)(\d)/.exec(s);
  return y ? "y" + y[1] : v ? "v" + v[1].toLowerCase() : i ? i[1].toLowerCase() + i[2] : null;
};
/** The first of `ours` that MP does not list (`listed(row)` is false) and that is graded like `grade`, or null. */
export function renamedTwin(grade, ours, listed) {
  const g = RANK(grade);
  return g ? ours.find((r) => !listed(r) && RANK(r.grade) === g) || null : null;
}

// Climbs merged into a row on ANOTHER wall or under another name than the source's. An importer finds the old one
// "missing" from its wall and adds it back: The Tooth's South Face came back the same night it was merged
// (2026-12-25). Add a line here when a merge keeps the row the source does NOT list on that wall.
const AWAY = JSON.parse(readFileSync(new URL("../data/merged-away-climbs.json", import.meta.url), "utf8")), plain = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** The id of the climb that `name` on wall `areaId` was merged into, or null. */
export const mergedAway = (areaId, name) => AWAY.find((m) => m.area === areaId && plain(m.name) === plain(name))?.keep || null;

// "Babel (a.k.a. Faux Bro)" -> ["Babel", "Faux Bro"]; a name with no second name in it -> [].
export function bothNames(name) {
  const m = /^(.+?)[\s,;:–-]*\(?\s*\b(?:a\.?\s?k\.?\s?a\.?|formerly|f\.?k\.?a\.?|originally|submitted as)(?=[\s:"“])[\s:.]*(.+?)\)?\s*$/i.exec(String(name || ""));
  return m ? [m[1], m[2]].map((s) => s.replace(/^[\s("“]+|[\s)"”]+$/g, "")).filter((s) => s.length > 2) : [];
}

/** Known answers, run by check:catalog-duplicates: a pattern that stops matching must not read as a clean catalog. */
export function selfTest() {
  const bad = [], eq = (a, b, w) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${w}: ${JSON.stringify(a)}`); };
  eq(bothNames("Babel (a.k.a. Faux Bro)"), ["Babel", "Faux Bro"], "a.k.a.");
  eq(bothNames("Dirty Business aka Tropic of Capricorn"), ["Dirty Business", "Tropic of Capricorn"], "aka");
  eq(bothNames("Bros Before Hobos (FKA Mushfaker)"), ["Bros Before Hobos", "Mushfaker"], "FKA");
  eq(bothNames("Kakadu"), [], "no second name");
  const ours = [{ id: "a", grade: "5.10b" }, { id: "b", grade: "V4" }];
  eq(renamedTwin("5.10c R", ours, () => false)?.id, "a", "same number grade");
  eq(renamedTwin("5.10c", ours, (r) => r.id === "a"), null, "still listed");
  eq(renamedTwin("V5", ours, () => false), null, "another grade");
  eq(mergedAway("wa_summer_fall_rock_2", "South face"), "wa_the_tooth_south_face", "merged away");
  eq(mergedAway("wa_the_tooth", "South Face"), null, "same name, another wall");
  return bad;
}
