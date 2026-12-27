// lib/routeWithEdits.js — the climb the route page draws: the catalog's route with climbers' edits laid over it, and
// the reports for it put in front of the catalog's own.
//
// AN EDIT SHOWS ONLY ONCE IT IS APPROVED (0382). A waiting one changes nothing on the page; it is handed over in
// `_pendingEdits`, YOURS ONLY, for the "awaiting review" mark. Without a database, edits live on this device and
// `live` says one is showing.
//
// WHAT IT ADDS TO THE ROUTE for the page to read, all keyed by the edit sheet's field names:
//   _pendingEdits        your edits still waiting, by field
//   _contribFields       fields where a climber's edit is showing: they win over researched text
//   _contribAgreed       how many climbers sent the value that is showing
//   _rappelsFromContrib  the rappel count was corrected, so the station table must not outvote it
//   _rackCounted         the rack was sent as counted rows
//
// Pure: values in, a route out. Which fields an edit may change is lib/routeEditFields.js. Moved out of App
// (ClimbMatch.jsx) on 2026-12-26 (MOVED in scripts/lib/guard-sources.mjs).
import { REMOVAL_NOTE } from "./db";
import { mergeObjEdit } from "./objKeys.js";
import { rackEditValue } from "./rack.js";
import { MERGED_FIELDS, propertyOf, storedValue } from "./routeEditFields.js";
import { FT_PER_M } from "./unitFactors.js";
import { sameEditValue } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   route: any,
 *   deviceEdits: Record<string, any> | undefined,
 *   contributions: any[] | null | undefined,
 *   uid: string | null | undefined,
 *   addedWaypoints: any[] | undefined,
 *   reports: any[],
 * }} o  deviceEdits: edits made without a database, by field. contributions: this route's rows of the edit ledger.
 *       reports: reports and logged climbs App holds, for every route.
 * @returns {any}
 */
export default function routeWithEdits(o) {
  const { route, uid } = o;
  const device = o.deviceEdits || {};
  const isLive = function (field) { return !!(device[field] && device[field].live); };
  const { approved, waiting } = readLedger(o.contributions || [], uid);

  /* ---------- THE VALUES ---------- */

  const changes = {};
  MERGED_FIELDS.forEach(function (field) {
    if (isLive(field)) changes[propertyOf(field)] = storedValue(field, device[field].value);
  });
  Object.keys(approved).forEach(function (field) { changes[propertyOf(field)] = storedValue(field, approved[field].value); });

  /* ONE FACT, TWO NAMES. The route holds each of these twice and different screens read different ones, so an edit
     writes both; otherwise the old number, or the longer old text, stays up somewhere. */
  if (changes.gainM != null) { changes.gainFt = Math.round(changes.gainM * FT_PER_M); changes.gainM = Math.round(changes.gainM); }
  if (changes.lossM != null) { changes.lossFt = Math.round(changes.lossM * FT_PER_M); changes.lossM = Math.round(changes.lossM); }
  if (changes.descent != null) changes.descentText = changes.descent;
  if (changes.rappels != null) changes._rappelsFromContrib = true;

  /* BLOCKS OF SEVERAL FACTS. An edit to one line must leave the rest of the block, including parts the sheet never
     shows. The first three are one level deep; the others are merged all the way down. */
  ["road", "access", "timing"].forEach(function (block) {
    if (changes[block]) changes[block] = Object.assign({}, route[block] || {}, changes[block]);
  });
  ["seasonalHazards", "climate", "crowds", "partnerRequirements", "seasonalGuidance", "emergency", "approachLogistics"].forEach(function (block) {
    if (changes[block] && typeof changes[block] === "object" && !Array.isArray(changes[block])) changes[block] = mergeObjEdit(route[block], changes[block]);
  });

  /* THE RACK: its counted rows, and its lines of text. Counted rows replace the rack whole, so no text then means no
     text, not the researched prose. */
  const showing = function (field) { return isLive(field) && device[field].value || (approved[field] ? approved[field].value : null); };
  const rackEdit = showing("rack") ? rackEditValue(showing("rack")) : null;
  const lines = (isLive("gear") || approved.gear ? storedValue("gear", isLive("gear") ? device.gear.value : approved.gear.value) : []).concat(rackEdit ? rackEdit.lines : []);
  if (rackEdit && rackEdit.items) { changes.rackItems = rackEdit.items; changes._rackCounted = true; }
  if (lines.length || changes._rackCounted) changes.gearTiers = Object.assign({}, route.gearTiers || {}, { required: lines });

  changes.waypoints = (changes.waypoints || route.waypoints || []).concat(o.addedWaypoints || []);

  /* ---------- WHAT THE PAGE SAYS ABOUT THEM ---------- */

  const pending = {}, agreed = {};
  Object.keys(device).forEach(function (field) {
    if (device[field].live) agreed[field] = device[field].agrees || 1;
    else if (!approved[field]) pending[field] = device[field];
  });
  Object.assign(pending, waiting);
  Object.keys(approved).forEach(function (field) { agreed[field] = Math.max(agreed[field] || 0, approved[field].climbers); });
  changes._pendingEdits = pending;
  changes._contribFields = Object.keys(agreed);
  changes._contribAgreed = agreed;

  const here = o.reports.filter(function (r) { return r.routeId === route.id; });
  return Object.assign({}, route, changes, { activity: here.concat(route.activity || []) });
}

/* THE LEDGER, one row per edit sent. For each field: the value that is showing (the latest approved, the database's
   own order, 0642) with how many climbers sent it, and your own edit if one is still waiting. */
function readLedger(rows, uid) {
  const approved = {}, waiting = {}; /* approved[field].since: when the field was last approved */
  const edits = rows.filter(function (r) { return r.kind === "field" && MERGED_FIELDS.indexOf(r.field) >= 0; });
  /* the owner may have changed the value while approving it */
  const valueOf = function (r) { return r.applied_value != null ? r.applied_value : r.value; };
  const latestFirst = function (a, b) {
    const reviewed = String(b.reviewed_at || b.created_at || "").localeCompare(String(a.reviewed_at || a.created_at || ""));
    return reviewed || String(b.created_at || "").localeCompare(String(a.created_at || ""));
  };

  edits.filter(function (r) { return r.status === "approved"; }).sort(latestFirst).forEach(function (r) {
    const now = approved[r.field] = approved[r.field] || { value: valueOf(r), since: "", senders: new Set(), climbers: 1 };
    if (String(r.reviewed_at || "") > now.since) now.since = String(r.reviewed_at);
    if (sameEditValue(r.field, valueOf(r), now.value)) now.senders.add(r.contributor || "anon");
    now.climbers = now.senders.size || 1;
  });
  edits.forEach(function (r) {
    if (r.status !== "pending" || !uid || r.contributor !== uid) return;
    /* an edit older than the value showing has been overtaken by it */
    const since = approved[r.field] ? approved[r.field].since : "";
    if (since && String(r.created_at || "") <= since) return;
    waiting[r.field] = { id: r.id, value: r.value, agrees: 1, live: false, by: [uid], mine: true, removes: r.review_note === REMOVAL_NOTE };
  });
  return { approved: approved, waiting: waiting };
}
