// The notification list does not come and go by itself (owner note, 2026-12-24: "It feels so random").
//
// WHY THIS EXISTS. Four separate faults made it look random, and none is a build error or reaches a browser walk:
//   1. most of the ~20 reads behind the list ran once, when the app opened, so new rows appeared by luck;
//   2. rows archived earlier were drawn until the account's archived ids arrived, then vanished;
//   3. each device wrote its whole read/archived state over the other's, so archived rows came back;
//   4. rows were listed read by read, undated, so a month-old kudos sat above this morning's reply.
// Sections 1-2 drive the pure rules (lib/alertState.js), and section 4 the list Home and the side panel draw
// (lib/alertsList.js), which must agree with the bell. Section 3 pins App to them, and fails when a read App
// lists as a source of the list is missing from the refresh rounds (lib/alertRefresh.js).
//
// WHAT IT CANNOT SEE: a source that App forgets to put in _alertReads, and whether a row renders.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const { ALERT_STATE_MAX, agreedState, alertStateDirty, alertTime, fitIds, mergeAlertState, mergeIds, newestFirst } = await import(pathToFileURL(path.join(ROOT, "lib/alertState.js")).href);

let failures = 0, ran = 0;
const ok = (cond, msg) => { ran++; if (!cond) failures++; console.log((cond ? "  ok    " : "  FAIL  ") + msg); };
const st = (seen, dismissed = [], deleted = [], prefs = { crew: true, requests: true }) => ({ seen, dismissed, deleted, prefs });
const set = (a) => a.slice().sort().join(",");

console.log("\ncheck:notifications-steady — 1. two devices, one account");
{
  const base = st(["a"], ["x"]);
  const m = mergeAlertState(st(["a", "b"], ["x"]), base, st(["a", "c"], ["x", "y"], ["z"]));
  ok(set(m.seen) === "a,b,c", "both devices' reads are kept");
  ok(set(m.dismissed) === "x,y" && set(m.deleted) === "z", "what the website archived and cleared stays away on the phone");
  ok(set(mergeAlertState(st(["a"], []), base, st(["a"], ["x"])).dismissed) === "", "restored here: it stays restored");
  ok(set(mergeAlertState(st(["a"], ["x"]), base, st(["a"], [])).dismissed) === "", "restored on the other device: restored here");
  ok(set(mergeAlertState(st([]), base, st([])).seen) === "" && set(mergeAlertState(st(["a"]), base, st([])).seen) === "a", "a read is never un-read by an older copy");
  const p = mergeAlertState(st([], [], [], { crew: false, requests: true }), st([]), st([], [], [], { crew: true, requests: false })).prefs;
  ok(p.crew === false && p.requests === false, "a switch turned off on each device: both stay off");
}
{
  // The website archives x and turns a switch off; before this phone hears of it, y is archived here and saved.
  const sent = st([], ["y"]), written = mergeAlertState(sent, st([]), st([], ["x"], [], { crew: false, requests: true }));
  const after = mergeAlertState(sent, sent, written); // App's `base` after a save is what was sent
  ok(set(written.dismissed) === "x,y" && set(after.dismissed) === "x,y" && after.prefs.crew === false, "a save made before hearing from the other device keeps what it did");
  ok(!alertStateDirty(after, agreedState(sent, written)), "and does not start a second save");
}
{
  const local = ["a", "b"];
  ok(mergeIds(local, ["a", "b"], ["b", "a"]) === local, "nothing changed: the same array (no extra render, no save loop)");
  const full = Array.from({ length: ALERT_STATE_MAX }, (_, i) => "n" + i);
  ok(mergeIds(["old", ...full], ["old", ...full], full).includes("old"), "an id a full list dropped for age is not taken as restored");
  const base = agreedState(st(["old", ...full]), st(full));
  ok(!alertStateDirty(st(["old", ...full]), base), "and is not sent back up for ever");
  const kept = fitIds(["live", ...full], new Set(["live"]));
  ok(kept.length === ALERT_STATE_MAX && kept.includes("live"), "over 300, a row still on the list keeps its read mark");
  ok(alertStateDirty(st(["a", "b"]), st(["a"])) && !alertStateDirty(st(["a"]), st(["a", "b"])), "a new read is saved; a longer account list is not a change");
}

console.log("\n2. the order");
{
  const now = Date.parse("2026-12-24T12:00:00Z");
  const l = [{ id: "old", ts: "2026-11-01T00:00:00Z" }, { id: "none" }, { id: "due", due: "2026-12-10" }, { id: "new", ts: "2026-12-24T09:00:00Z" }, { id: "ahead", due: "2027-02-01" }, { id: "ms", ts: Date.parse("2026-12-20T00:00:00Z") }];
  ok(newestFirst(l, now).map((n) => n.id).join() === "ahead,new,ms,due,old,none", "newest first, whatever read it came from; undated last");
  ok(newestFirst([{ id: 1 }, { id: 2 }], now).map((n) => n.id).join() === "1,2", "equal rows keep their order");
  ok(alertTime("2026-12-10") === new Date(2026, 11, 10).getTime() && alertTime("nonsense") === 0 && alertTime(null) === 0, "a bare date is the local day; nonsense is no time");
}

console.log("\n3. App goes through them");
// with the hooks that left App stitched back in: friends and group events are read in lib/useFriends.js and
// lib/useGroupFeeds.js since 2026-12-26
const app = readAppFile(path.join(ROOT, "ClimbMatch.jsx")), refresh = read("lib/alertRefresh.js"), db = fs.readdirSync(path.join(ROOT, "lib")).filter((f) => /^db-.*\.js$/.test(f)).map((f) => read("lib/" + f)).join("\n");
const list = /const _alertReads=\[([^\]]+)\]/.exec(app);
if (!list) ok(false, "App's _alertReads list could not be read");
else {
  const reads = list[1].split(",").map((x) => x.trim());
  ok(reads.length >= 20, `${reads.length} reads behind the list`);
  for (const q of reads) {
    const hook = new RegExp("\\b" + q + "\\s*=\\s*(use\\w+)\\(").exec(app);
    const key = hook && new RegExp("export function " + hook[1] + "\\([\\s\\S]*?queryKey: \\[\"([\\w-]+)\"").exec(db);
    if (!key) { ok(false, `${q}: its query key could not be found`); continue; }
    ok(refresh.includes('"' + key[1] + '"'), `${q} ("${key[1]}") is asked again while the app is open`);
  }
}
ok(/const mergedNotifs=newestFirst\(/.test(app), "the list is put in time order");
ok(/if\(_alertsHeld\|\|\(USE_DB&&!uid\)\)return \{mergedNotifs:\[\]/.test(app), "the list waits for the account's archived ids");
ok(/saveMyNotificationState[\s\S]{0,400}mergeAlertState\(local, base, await readNotificationState\(userId\)\)/.test(db), "a save merges with the account's copy first");
ok(/isStaleByTime\(OLD_MS\)/.test(refresh) && !/\bstale:/.test(refresh), "a refresh round goes by the data's age, not react-query's timer flag");
ok(/if\(_notifBase\.current===_b\)_notifBase\.current=_alertState;/.test(app), "after a save, base is what was sent, not the merged row");
ok(/cm-push-arrived/.test(read("public/sw.js")) && /cm-push-arrived/.test(app), "a push that arrives refreshes an open app");
const panel = /<div data-cm-notif-list="" style=\{page\?(\{[^}]*\}):(\{[^}]*\})\}>/.exec(read("lib/NotifPanel.jsx"));
ok(!!panel && !/overflow|maxHeight/.test(panel[1]), "as a page the list is not a second scroll box (it kept the wheel from the page: nothing scrolled)");
ok(!!panel && /flex:"1 1 auto"/.test(panel[2]) && /overflowY:"auto"/.test(panel[2]) && !/vh/.test(panel[2]), "as the phone's sheet it scrolls over the whole screen under its header");

console.log("\n4. Home's list and the bell agree");
{
  // the two names it takes from core and the two rules from lib/newAlerts.js, without loading the app
  const stub = (/** @type {string} */ contents) => ({ contents, loader: /** @type {const} */ ("js") });
  const { outputFiles } = await build({
    entryPoints: [path.join(ROOT, "lib/alertsList.js")], bundle: true, write: false, format: "esm",
    plugins: [{ name: "stub-core", setup(b) {
      b.onLoad({ filter: /ClimbMatchCore\.jsx$/ }, () => stub('export const C = {}, pubName = (p) => p.name, pubFirst = (p) => p.name;'));
      b.onResolve({ filter: /^react$/ }, () => ({ path: "react", namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, () => stub("export const useCallback = 0, useEffect = 0, useMemo = 0, useState = 0;"));
    } }],
  });
  const alertsList = (await import("data:text/javascript," + encodeURIComponent(outputFiles[0].text))).default;
  const bell = [{ id: "cinvdb_c1" }, { id: "gjr_g1_u2" }, { id: "ginv_g9" }, { id: "ltag_l1", text: "tagged" }, { id: "kudos_1", read: true }];
  const list = (over = {}) => alertsList({
    nobody: false, requestsOn: true, putAway: new Set(), readKnown: true, isNew: () => false,
    bell, tagsAndEvents: [bell[3]], friendRequests: [{ id: "u1", name: "Uma" }], requestTimes: {},
    crewInvites: [{ crew_id: "c1" }], crewInvitePlace: () => ({ name: "Index" }), groups: [{ id: "g1", name: "Mine" }],
    groupRequests: [{ type: "join", groupId: "g1", climberId: "u2" }, { type: "invite", groupId: "g9", groupName: "Theirs" }],
    crewJoinRequests: [], crews: [{ id: "c2" }], crewsNeedingMyDay: [], placeOf: () => null, memberById: () => null,
    unreadDms: [], crewUnread: { c2: 3 }, open: {}, ...over,
  });
  const ids = (/** @type {any} */ l) => l.waiting.map((/** @type {any} */ w) => w.id).join();
  const all = list();
  ok(ids(all) === "freq_u1,cinvdb_c1,gjr_g1_u2,ginv_g9,cun_c2_3,ltag_l1" && all.notifs.map((n) => n.id).join() === "kudos_1", "a row that waits on you is drawn once, under the bell's own id");
  ok(all.notifN === 4 && all.newN === 5, "what waits on an answer counts until answered; a read row does not");
  ok(all.waiting[3].text === "Group invite — Theirs", "an invite names the group you are not in yet");
  ok(ids(list({ putAway: new Set(["gjr_g1_u2", "cinvdb_c1"]) })) === "freq_u1,ginv_g9,cun_c2_3,ltag_l1", "archived or cleared in the bell: gone from Home too");
  ok(ids(list({ requestsOn: false, tagsAndEvents: [], friendRequests: [] })) === "cun_c2_3", "Requests & vouches off: no request on Home either");
  ok(ids(list({ nobody: true })) === "" && list({ nobody: true }).newN === 0, "a guest has nothing waiting");
}
ok(/putAway:new Set\(dismissedNotifs\.concat\(deletedNotifs\)\)/.test(app), "App hands it both the archived and the cleared ids");
ok(/const _notifRequests=\([^)]*\)?[^?]*notifPrefs\.requests===false/.test(app), "the switch takes friend requests out of the bell");

if (failures) { console.error(`\ncheck:notifications-steady FAILED — ${failures} of ${ran}.`); process.exit(1); }
console.log(`\ncheck:notifications-steady: ok — ${ran} assertion(s).`);
