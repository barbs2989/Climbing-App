// lib/mergeStoredCrews.js — a fresh read of your crews, laid over the crews on screen.
//
// THE DATABASE OWNS most of a crew: its people, days, plan, gear and settings (`FROM_THE_DATABASE`). THE SCREEN OWNS
// the rest: a crew's id (one you started this session keeps the id it was given then), what you archived or cleared,
// and anything about a crew that was never saved.
//
// A crew you are only INVITED to is not one of yours yet: it is a card to accept or decline, from another read.
//
// Pure: lists in, a list out. When nothing changed it hands back the SAME list, and the same crew object for each crew
// that did not change, so the screens have nothing to redraw. Moved out of App (ClimbMatch.jsx) on 2026-12-26.

/* One list, read twice: to see whether a crew changed and to copy it when it did. As two lists they had drifted, and
   a change to a field missing from the first never reached the card. */
const FROM_THE_DATABASE = [
  "routeId", "areaId", "discipline", "cap", "private", "openNote", "shareToken", "shareOn",
  "_organizerId", "_myStatus", "removeVotes",
  "dates", "dayAcks", "dayRanks", "dateProposers", "date", "dateForced", "dateAuto",
  "meetPlace", "meetTime", "meetLat", "meetLng",
  "floatPlan", "myFloatFiling", "itinerary", "itineraryBy",
  "gearClaims", "gearExtras", "_myGearExtras", "gearCounts", "gearWanted",
];
const GEAR = ["gearClaims", "gearExtras", "_myGearExtras", "gearCounts", "gearWanted"];

/* A field nobody has filled in is written several ways (missing, null, "", {}, []); they are the same crew. */
const asText = function (value) {
  const text = JSON.stringify(value);
  return value == null || value === false || text === '""' || text === "{}" || text === "[]" ? "" : text;
};
const pick = function (from, fields) {
  const out = {};
  fields.forEach(function (f) { out[f] = from[f]; });
  return out;
};

/**
 * @param {any[]} onScreen  the crews on screen
 * @param {any[]} stored    the crews just read (lib/crewFromRow.js)
 * @param {{ seen: Set<any>, gearSaving: (dbId: any) => boolean }} o  seen: crews an EARLIER read returned; one of those
 *        missing from this read was disbanded, or you are out of it. A crew you just started was in no read yet, so it
 *        stays. gearSaving: your gear changes to this crew are still being sent, so this read is older than the card.
 * @returns {any[]}
 */
export default function mergeStoredCrews(onScreen, stored, o) {
  const yours = stored.filter(function (c) { return c._myStatus !== "invited"; });
  const storedById = new Map(yours.map(function (c) { return [c._dbId, c]; }));
  const invited = new Set(stored.filter(function (c) { return c._myStatus === "invited"; }).map(function (c) { return c._dbId; }));

  const kept = onScreen.filter(function (c) {
    const gone = o.seen.has(c._dbId) && !storedById.has(c._dbId);
    return !(c._dbId && (gone || invited.has(c._dbId)));
  });
  const updated = kept.map(function (c) {
    const read = c._dbId ? storedById.get(c._dbId) : null;
    if (!read) return c;
    const fresh = pick(o.gearSaving(c._dbId) ? Object.assign({}, read, pick(c, GEAR)) : read, FROM_THE_DATABASE);
    /* an example climber (a number, never a uuid) exists only on this device */
    const examples = (c.members || []).filter(function (m) {
      return typeof m.climberId !== "string" && m.climberId !== 0 && !read.members.some(function (x) { return x.climberId === m.climberId; });
    });
    fresh.members = read.members.concat(examples);
    const same = Object.keys(fresh).every(function (f) { return asText(c[f]) === asText(fresh[f]); });
    return same ? c : Object.assign({}, c, fresh);
  });

  const shown = new Set(onScreen.map(function (c) { return c._dbId; }).filter(Boolean));
  /* first in the list, as the read sorts them: a crew you just joined is the one you want to see */
  const added = yours.filter(function (c) { return !shown.has(c._dbId); });
  const changed = added.length > 0 || kept.length !== onScreen.length || updated.some(function (c, i) { return c !== kept[i]; });
  return changed ? added.concat(updated) : onScreen;
}
