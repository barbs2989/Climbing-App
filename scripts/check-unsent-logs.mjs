#!/usr/bin/env node
// check:unsent-logs — a climb logged with no signal is kept on the device, and sent once.
//
//   1. lib/unsentLogs.js, run against an in-memory IndexedDB: newest copy wins, a drop does not take a newer copy,
//      each account sees its own, photos come back, a refused log stops being sent.
//   2. lib/logLimits.js: the dates and numbers the form keeps out of a save match the database's own checks.
//   3. The seams, read from the source: the log is kept before it is sent, the insert carries its own id, a second
//      insert of that id is an update, "Remove track" reaches the account, and a logbook is read past 1000 rows.
//   4. The topo photo added while logging, and the track sent for review: the photo is kept before it is sent, goes up
//      under an id made on the device (a second send is refused, which reads as landed), and stays kept on a connection
//      failure; a track taken off the log, off a report no longer public, or gone with a deleted log, is taken back.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { installIdbShim } from "./lib/idb-shim.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };

installIdbShim();
const { newRowId, keepUnsent, dropUnsent, markRefused, listUnsent, isRefusal } = await import("../lib/unsentLogs.js");
const { outOfRange, okLogDate } = await import("../lib/logLimits.js");

const A = "account-a", B = "account-b", id = newRowId();
ok(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id), "a row id is a uuid");
const photo = URL.createObjectURL(new Blob(["jpeg"]));
const put = (rowId, uid, entry) => keepUnsent({ rowId, uid, lid: "log_" + rowId, isCond: false, saved: false, entry });
const first = put(id, A, { text: "one", photos: [photo], photoAlts: { [photo]: "the ridge" } });
const second = put(id, A, { text: "two", photos: [photo, "https://x/kept.jpg"], photoAlts: { [photo]: "the ridge" } });
put(newRowId(), B, { text: "someone else", photos: [] });
ok(await first.kept && await second.kept, "both saves were kept");
dropUnsent(id, first.seq);
let mine = await listUnsent(A);
ok(mine.length === 1 && mine[0].entry.text === "two", "one record a log, the newest; the older save's drop leaves it");
ok(mine[0].entry.photos.length === 2 && mine[0].entry.photoAlts[mine[0].entry.photos[0]] === "the ridge", "its photos and their descriptions come back");
await markRefused(id, first.seq);
ok(!(await listUnsent(A))[0].refused, "an older save's refusal does not stop the newer one");
await markRefused(id, second.seq);
ok((await listUnsent(A))[0].refused === true, "a refused log is marked");
ok(await put(id, A, { text: "three" }).kept && !(await listUnsent(A))[0].refused, "editing it clears the mark, so it is sent again");
await dropUnsent(id);
ok((await listUnsent(A)).length === 0 && (await listUnsent(B)).length === 1, "a drop takes only its own log");
ok(isRefusal({ code: "23514" }) && isRefusal({ code: "P0001" }), "a broken check is a refusal");
ok(![{ message: "Failed to fetch" }, { code: "57014" }, { code: "42501" }, { code: "PGRST301" }, null].some(isRefusal), "no signal, a timeout and an expired session are not");

const T = "2026-12-25";
ok(okLogDate(T, T) && !okLogDate("2026-12-26", T) && !okLogDate("", T) && !okLogDate("0206-12-01", T), "a log's day is a real one, up to today");
ok(["", null, "0", "200", 200].every((v) => !outOfRange("rapCount", v)) && outOfRange("rapCount", "201"), "rappel count: 0 to 200, or blank");
const sql = read("SUPABASE_SCHEMA.sql");
ok(/rappel_count >= 0\) AND \(rappel_count <= 200/.test(sql) && /rappel_longest_m >= 1\) AND \(rappel_longest_m <= 200/.test(sql) && outOfRange("rapLongestM", 201) && !outOfRange("rapLongestM", 200), "...the same limits the database checks");

const app = read("ClimbMatch.jsx"), db = read("lib/db-logs.js"), sheet = read("src/components/LogClimbSheet.tsx"), form = read("lib/LogAscent.jsx");
const keepAt = app.indexOf("keepUnsent({"), sendAt = app.indexOf("createClimbLog(uid,");
ok(keepAt > 0 && sendAt > keepAt, "App keeps the log before it sends it");
ok(/createClimbLog\(uid,e\.routeId,Object\.assign\(\{id:_rowId\},payload\)\)/.test(app), "the insert carries the id made on the device");
ok(/error\.code === "23505" && row\.id/.test(db), "an insert that had already landed becomes an update");
ok(/else if\(e\.gpxTrack===null\)payload\.gpx_track=null/.test(app) && /merged\.gpxTrack===undefined&&old&&old\.gpxTrack/.test(sheet) && /x\.gpxTrack\|\|hadTrack\.current\)\?null:undefined/.test(form), "Remove track is sent, not undone on the way");
for (const f of ["useMyLogs", "useClimberReports", "useUserLogs"]) {
  const i = db.indexOf("export function " + f + "("), body = db.slice(i, db.indexOf("\nexport ", i + 10));
  ok(i > 0 && /everyLog\(/.test(body), f + " reads every page of a logbook");
}

console.log(failures ? `\ncheck:unsent-logs FAILED — ${failures} finding(s).` : "\ncheck:unsent-logs passed.");
{
  const topos = read("lib/unsentTopos.js"), photos = read("lib/db-photos.js"), form = read("lib/LogAscent.jsx"), contrib = read("lib/db-contributions.js"), del = read("lib/deleteLogEntry.js"), app2 = read("ClimbMatch.jsx");
  const body = app2.slice(app2.indexOf("const addLogTopo=function"), app2.indexOf("const withdrawLogTrack="));
  const k = body.indexOf("keepUnsentTopo("), s2 = body.indexOf("sendKeptTopo(");
  ok(k > 0 && s2 > k, "App keeps a log's topo photo before it sends it");
  ok(/_held&&isConnectionFailure\(e\)\?"No signal/.test(body), "with no signal it says the photo is kept, only when the device did keep it");
  ok(/uploadTopoPhoto\(rec\.areaId, rec\.routeId, rec\.file, undefined, undefined, rec\.id\)/.test(topos) && /insert\(\{ \.\.\.\(id \? \{ id \} : \{\}\), area_id: areaId, route_id: routeId/.test(photos), "the photo goes up under the id made on the device");
  ok(/code === "23505"\)\) \{/.test(topos) && /if \(photoRefused\(e\) \|\| rec\.tries >= TRIES_MAX\) await drop\(rec\.id\);/.test(topos) && /return isRefusal\(e\) \|\|/.test(topos), "a second send of that id reads as landed; only a refusal of THIS photo lets it go (an expired sign-in or a server error keeps it)");
  ok(/if \(topoStillKept\(e\)\) break;/.test(read("lib/useUnsentTopos.js")), "a photo still kept is tried again later without a couldn't-add toast");
  ok(/sending\.get\(rec\.id\)/.test(topos), "one send per photo at a time");
  ok(/useUnsentTopos\(\{uid:USE_DB\?uid:null/.test(app2), "App sends kept topo photos when there is a way through");
  ok(/onWithdrawGpxTrack&&withdrawn\.current!==_old&&\(!keepTrack\|\|visibility!=="public"\)/.test(form), "the form takes a sent track back when it is removed or the report is no longer public");
  ok(/\.eq\("status", "pending"\)\.eq\("contributor", me\)/.test(contrib) && /same\(r\.value\[0\], pts\[0\]\) && same\(r\.value\[r\.value\.length - 1\], pts\[pts\.length - 1\]\)/.test(contrib), "only the climber's own waiting edit that is this track is taken back");
  ok(/withdrawMyWaitingTrack\(had\.routeId, had\.gpxTrack\.pts\)/.test(del), "deleting a log takes its waiting track back");
}

process.exit(failures ? 1 : 0);
