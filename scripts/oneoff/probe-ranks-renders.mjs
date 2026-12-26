// Renders Ranks (lib/Leaderboards.jsx) server-side in BOTH populations, with no network and no
// browser: the signed-out demo board, and the signed-in board fed by leaderboard() rows seeded
// straight into the query cache (the shape 0194 returns). Written 2026-09-24 when the box was too
// oversubscribed for a browser walk. Asserts every board renders, real rows reach the screen,
// no report button sits on a row (since 2026-11-18), no Backed-climbs-only switch or "N of M backed" line (gone 2026-12-02),
// a real row prints your match % with that climber, the signed-in board opens on Near me, and no example profile is
// mixed into the real board.
//   node scripts/oneoff/probe-ranks-renders.mjs
import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require_ = createRequire(import.meta.url);
const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Leaderboards from ${JSON.stringify(path.join(ROOT, "lib/Leaderboards.jsx"))};
import RankBreakdown from ${JSON.stringify(path.join(ROOT, "lib/RankBreakdown.jsx"))};
import ReactDOM from "react-dom";
export function renderSheet(target, seed) {
  ReactDOM.createPortal = (el) => el;  // server render: draw the sheet in place
  if (typeof globalThis.document === "undefined") globalThis.document = { body: null };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // the sheet keys its query by the opening (target.openedAt, else its own id): a fixed one the seeds are keyed by
  (seed || []).forEach(([k, v]) => qc.setQueryData(k[0] === "rank_breakdown" ? [k[0], k[1], k[2], k[3], 1] : k, v));
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: qc }, React.createElement(RankBreakdown, { target: { ...target, openedAt: 1 }, onClose: () => {} })));
}
import { ME } from ${JSON.stringify(path.join(ROOT, "ClimbMatchCore.jsx"))};
export const me = ME;
export function render(props, seed) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  (seed || []).forEach(([k, v]) => qc.setQueryData(k, v));
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: qc },
    React.createElement(Leaderboards, props)));
}
`;
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-ranks-")), "bundle.cjs");
await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs",
  platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" },
  outfile: out, logLevel: "error" });
const { render: render0, me: ME, renderSheet } = require_(out);
// The signed-in board opens on Near me (2026-12-02): every Overall seed is mirrored under the Near-me key (radius 120),
// so a section written for Overall still reads its rows.
// The signed-in scope is derived from the climber's own zip (["my-zip", uid]); a seed that names none gets one, so the
// board opens on Near me as it does for a climber with a home zip.
const render = (props, seed) => { const s = seed && seed.flatMap(([k, v]) => k[1] !== "overall" ? [[k, v]]
  : [[k, v], [k[0] === "leaderboard" ? ["leaderboard", "near", k[2], 120, k[4]] : [k[0], "near", k[2], k[3], 120, k[5]], v]]);
  if (s && props.uid && !s.some(([k]) => k[0] === "my-zip")) s.push([["my-zip", props.uid], { zip: "98225", lat: 48.75, lng: -122.48 }]);
  return render0(props, s); };
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

let failures = 0;
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const ok = (m) => console.log("  ok    " + m);
const base = { myTrust: 5, meLive: null, logs: [], connections: [], showOnRanks: true, blocked: [],
  rankDisc: "all", setRankDisc: () => {}, setRankBoard: () => {}, routeById: () => null,
  onView: () => {}, onClimb: () => {}, onMessage: () => {}, friendState: () => "none", onFriend: () => {}, onReport: () => {} };

// Stats in 0194's shape. Distinctive values that appear nowhere in the codebase, so a pass can
// only have come from the seeded rows.
const st = (logged, backed, pts) => ({ logged, backed, daysYr: 3, vertYr: 4321, classics: 2,
  sends: { sport: { life: 2, yr: 2 }, rock: { life: 2, yr: 2 } }, points: { all: pts, sport: pts, rock: pts },
  onsights: { sport: { life: 1, yr: 1 }, rock: { life: 1, yr: 1 } }, onsightPts: { sport: 20, rock: 20 },
  peaks: { life: 1, yr: 1 } });
const ROWS = [
  { user_id: "11111111-1111-1111-1111-111111111111", is_me: true, name: "Me", username: "me", show_name: true,
    avatar: "", location: "Seattle", disciplines: ["sport"], dist_mi: null, no_origin: false, trust: 5,
    catches: 0, vouches: 0, contribs: 0, stats: { all: st(8, 2, 111), backed: st(2, 2, 71) } },
  { user_id: "22222222-2222-2222-2222-222222222222", is_me: false, name: "Qorvath Plinz", username: "qorvath",
    show_name: true, avatar: "", location: "Bellingham", disciplines: ["sport"], dist_mi: null, no_origin: false,
    trust: 17, catches: 7, vouches: 3, contribs: 9, stats: { all: st(13, 4, 5173), backed: st(4, 4, 2911) } },
];
const seed = [[["leaderboard", "overall", null, null, ""], ROWS], [["leaderboard", "near", null, 120, ""], ROWS],
  [["leaderboard-top-climbs", "overall", null, "all", null, ""], [{ route: { id: "probe_route_x", name: "Zyxwv Arete", grade: "5.9", discipline: "alpine", area_id: "probe_area" }, area_name: "Probe Crag", climbers: 3, avg_stars: 4.3 }]]];

// No "catches": the Belay board went 2026-11-05 with the rest of belay catches.
// No "active" (Logged) or "sendsLife": both boards went 2026-12-02 (0568).
const BOARDS = ["vouched", "points", "onsight", "vert", "days", "peaksLife", "climbs", "classics_b", "contribs"];
// 1. The real board, every board id.
for (const b of BOARDS) {
  let h; try { h = text(render({ ...base, rankBoard: b, uid: "11111111-1111-1111-1111-111111111111", useDb: true }, seed)); }
  catch (e) { fail(`real/${b} threw: ${e.message.split("\n")[0]}`); continue; }
  if (b === "climbs") { h.includes("Zyxwv Arete") && h.includes("3 climbers") ? ok("real/climbs shows the server's top climb") : fail("real/climbs missing the seeded route"); continue; }
  if (!h.includes("Qorvath Plinz") && !h.includes("@qorvath")) fail(`real/${b}: the real climber is not on the board`);
  if (/Example profiles/.test(h)) fail(`real/${b}: the example-profile caveat renders on a real board`);
  if (/Alex Rivera|Sam Chen|Jordan/.test(h)) fail(`real/${b}: a seed climber appears on the real board`);
  const want = { points: "5,173", vouched: "3", contribs: "9" }[b];
  if (want && !h.includes(want)) fail(`real/${b}: expected the server value ${want}`);
  const logBoard = !["trust", "catches", "vouched", "contribs"].includes(b);
  if (h.includes("Backed climbs only")) fail(`real/${b}: the Backed-climbs-only switch is back (removed 2026-12-02)`);
  if (/ of \d+ backed/.test(h)) fail(`real/${b}: the "N of M backed" line is back (the row prints the match % now)`);
  // No ⚑ on the board since 2026-11-18 (owner: the signed-out board "looks cleaner"): Report is on the profile.
  const raw = render({ ...base, rankBoard: b, uid: "11111111-1111-1111-1111-111111111111", useDb: true }, seed);
  if (/Report .*climbs or ranking/.test(raw)) fail(`real/${b}: a report control is back on the row`);
  if (logBoard && !/aria-label="How [^"]* got /.test(raw)) fail(`real/${b}: the value no longer opens the climbs behind it`);
  if (/dashed/.test(raw.match(/<button[^>]*aria-label="How [^"]*"[^>]*>/)?.[0] || "")) fail(`real/${b}: the value is boxed again`);
  ok(`real/${b} renders`);
}
// 3. The demo board: still renders, still labels its examples, offers no Contributions board.
for (const b of BOARDS.filter((x) => x !== "contribs")) {
  let h; try { h = text(render({ ...base, rankBoard: b, uid: null, useDb: false })); }
  catch (e) { fail(`demo/${b} threw: ${e.message.split("\n")[0]}`); continue; }
  if (/Report .*climbs or ranking|Backed climbs only|Qorvath/.test(h)) fail(`demo/${b}: a real-mode control leaked into the demo board`);
  ok(`demo/${b} renders`);
}
const demoOptions = render({ ...base, rankBoard: "days", uid: null, useDb: false });
/value="contribs"/.test(demoOptions) ? fail("demo offers a Contributions board it cannot fill") : ok("demo does not offer Contributions");
/value="contribs"/.test(render({ ...base, rankBoard: "days", uid: "u", useDb: true }, seed)) ? ok("real offers Contributions") : fail("real board lacks Contributions");
// 4. A failed read says so instead of rendering an empty board.
{
  const h = text(render({ ...base, rankBoard: "points", uid: "u", useDb: true }, []));
  /Loading rankings|couldn’t be read|Couldn’t load the rankings/.test(h) ? ok("real board with no data is loading/unread, not empty") : fail("real board with no data renders as empty");
}
// 5. The 0323 audit: a discipline board reads that discipline's counts (stats.by), a climber with
//    nothing on a board is not ranked on it, equal scores share a rank, and no ⚑ column is drawn.
{
  const by = (days, vert) => ({ sport: { logged: 4, backed: 1, daysYr: days, vertYr: vert, classics: 1, peaks: { life: 0, yr: 0 } },
    rock: { logged: 4, backed: 1, daysYr: days, vertYr: vert, classics: 1, peaks: { life: 0, yr: 0 } } });
  const row = (id, name, pts, days, extra) => ({ user_id: id, is_me: false, name, username: name.toLowerCase().replace(/\W/g, ""), show_name: true,
    avatar: "", location: "Leavenworth", disciplines: ["sport"], dist_mi: null, no_origin: false, trust: 9, catches: 0, vouches: 0, contribs: 0,
    stats: { all: { ...st(9, 1, pts), by: by(days, 0), ...extra }, backed: st(1, 1, 0) } });
  const ROWS2 = [ROWS[0],
    row("33333333-3333-3333-3333-333333333333", "Tiea Uno", 6061, 47),
    row("44444444-4444-4444-4444-444444444444", "Tieb Dos", 6061, 12),
    { ...row("55555555-5555-5555-5555-555555555555", "Nulla Zero", 0, 0), stats: { all: { ...st(0, 0, 0), sends: { sport: { life: 1, yr: 1 } }, points: { all: 0, sport: 0 }, by: by(0, 0) }, backed: st(0, 0, 0) } }];
  const seed2 = [[["leaderboard", "overall", null, null, ""], ROWS2]];
  const props = { ...base, uid: "11111111-1111-1111-1111-111111111111", useDb: true };
  const pts = render({ ...props, rankBoard: "points" }, seed2);
  const firsts = (pts.match(/aria-label="#1, /g) || []).length, thirds = (pts.match(/aria-label="#3, /g) || []).length;
  firsts === 2 && thirds === 1 ? ok("equal scores share rank 1, and the next climber is #3") : fail(`ties: ${firsts} row(s) at #1 and ${thirds} at #3 (want 2 and 1)`);
  /Nulla Zero/.test(text(pts)) ? fail("a climber with 0 points is ranked on Send points") : ok("a climber with 0 points is not ranked");
  /aria-label="Report Tiea Uno’s climbs or ranking"/.test(pts) ? fail("a real row carries ⚑ again (Report lives on the profile)") : ok("no ⚑ column on the board");
  const days = text(render({ ...props, rankDisc: "sport", rankBoard: "days" }, seed2));
  days.includes("47") && days.includes("12") ? ok("the Sport board's Days are the sport days (stats.by), not the career total") : fail("the Sport board's Days did not read stats.by.sport");
  const help = text(pts);
  /Career performance points|Climbs are self-reported/.test(help) ? fail("the scoring text still renders on the board (it lives in Help › Ranks)") : ok("the scoring text is off the board");
}
// 6. 0379: past #100 the server returns only some board's top 100, so your place and the board's
//    size come from your row's stats.standing, not from counting the rows that came back.
{
  const me = { ...ROWS[0], stats: { ...ROWS[0].stats, standing: { "all|all|points": [250, 4321] } } };
  const seed3 = [[["leaderboard", "overall", null, null, ""], [me, ROWS[1]]]];
  const h = render({ ...base, rankBoard: "points", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, seed3);
  const t = text(h);
  !/data-cm-page-figures/.test(h) && !/#250\s*of 4,321 climbers/.test(t) ? ok("no figures at the top of Ranks (owner, 2026-12-26); the standing is read below, from the footer and your pinned row") : fail("the figures row is back at the top of Ranks");
  /The top 100 of 4,321 climbers ranked/.test(t) ? ok("the footer names the board's true size") : fail("the footer counted the returned rows");
  /aria-label="#250, /.test(h) ? ok("your pinned row carries your true rank") : fail("your pinned row shows a rank counted from the returned rows");
  const old = render({ ...base, rankBoard: "points", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, seed);
  /aria-label="#2, /.test(old) ? ok("without stats.standing (before 0379) the board still counts its rows") : fail("the pre-0379 fallback broke");
}
// 7. 2026-12-02: the signed-in board opens on Near me (seeded only under the near key, it still lists the climber), the
//    signed-out one on Overall, and neither offers Logged or Total sends.
{
  const nearOnly = [[["leaderboard", "near", null, 120, ""], ROWS]];
  const h = render({ ...base, rankBoard: "days", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, nearOnly);
  /Qorvath Plinz/.test(text(h)) ? ok("the signed-in board opens on Near me") : fail("the signed-in board did not read the Near me scope first");
  /aria-current="true"[^>]*>Near me</.test(h) ? ok("...and marks Near me as the scope") : fail("Near me is not the selected scope");
  /aria-current="true"[^>]*>Overall</.test(render({ ...base, rankBoard: "days", uid: null, useDb: false })) ? ok("signed out it opens on Overall") : fail("the signed-out board does not open on Overall");
  // No home zip: straight to Overall, never a Near-me board of one first (review #4161).
  const noZip = render({ ...base, rankBoard: "days", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, [[["my-zip", "11111111-1111-1111-1111-111111111111"], null], ...nearOnly.map(([k]) => [["leaderboard", "overall", null, null, ""], ROWS])]);
  /aria-current="true"[^>]*>Overall</.test(noZip) && !/no home zip code yet/.test(noZip) ? ok("a climber with no home zip opens straight on Overall") : fail("a climber with no home zip did not open on Overall");
  // A zip the centroid table cannot place has nothing to measure from: Overall too (review #4161).
  const unplaced = render({ ...base, rankBoard: "days", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, [[["my-zip", "11111111-1111-1111-1111-111111111111"], { zip: "00000" }], [["leaderboard", "overall", null, null, ""], ROWS]]);
  /aria-current="true"[^>]*>Overall</.test(unplaced) ? ok("a zip with no coordinate opens on Overall") : fail("a zip with no coordinate opened on Near me");
  // Zip not read yet: the board waits, it does not show a scope it may leave.
  const waiting = text(render({ ...base, rankBoard: "days", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, [[["leaderboard", "near", null, 120, ""], ROWS], [["my-zip", "x"], null]]));
  /Loading rankings/.test(waiting) && !/Qorvath/.test(waiting) ? ok("while the zip is unread the board says it is loading") : fail("the board drew a scope before knowing the zip");
  /value="active"|value="sendsLife"/.test(h + render({ ...base, rankDisc: "sport", rankBoard: "days", uid: "u", useDb: true }, seed)) ? fail("Logged or Total sends is still offered") : ok("Logged and Total sends are not offered");
}
// 8. A real row prints YOUR MATCH % with that climber (Find partners' realMatchPct), once its reads have landed.
{
  const Q = "22222222-2222-2222-2222-222222222222", ME_ID = "11111111-1111-1111-1111-111111111111";
  const prow = { id: Q, name: "Qorvath Plinz", username: "qorvath", show_name: true, disciplines: ["sport", "trad"], sport_grade: "5.10a", trad_grade: "5.9",
    availability: ["Weekends"], avail_week: [], hiking_speed_ft_hr: 1200, climb_grades: {}, discoverable: true };
  const mSeed = [...seed, [["partner-rows-by-ids", Q], { [Q]: prow }], [["match-objectives-of-users", Q], { [Q]: [] }],
    [["partner-areas-of-users", Q], { [Q]: [{ areaId: "zz_a", name: "Probe Area", path: "zz.zz_a", disciplines: ["sport"] }] }], [["reliability-of", Q], {}], [["reliability-of", ME_ID], {}], [["verified-users", Q], new Set()]];
  // The viewer needs a profile to score against: the card's own rule prints no % with 3+ unknown signals.
  Object.assign(ME, { disciplines: ["sport"], sportGrade: "5.10a", availability: ["Weekends"], hikingSpeedFtHr: 1100, partnerAreaPaths: ["zz.zz_a"], objectiveIds: [], matchObjectiveIds: [] });
  const h = text(render({ ...base, rankBoard: "days", uid: ME_ID, useDb: true }, mSeed));
  /Bellingham · \d{2}% match/.test(h) ? ok(`a real row prints the match % ("${(h.match(/Bellingham · \d{2}% match/) || [""])[0]}")`) : fail("a real row with every read landed prints no match %");
  const hid = text(render({ ...base, rankBoard: "days", uid: ME_ID, useDb: true }, mSeed.map(([k, v]) => k[0] === "partner-rows-by-ids" ? [k, { [Q]: { ...prow, discoverable: false } }] : [k, v])));
  /% match/.test(hid) ? fail("a climber not listed for partners still shows a match %") : ok("a climber not listed for partners shows no match %");
  const h0 = text(render({ ...base, rankBoard: "days", uid: ME_ID, useDb: true }, seed));
  /% match/.test(h0) ? fail("a row prints a match % before its reads have landed") : ok("no match % while the reads are pending");
}
// 9. The Send points sheet (0568): backed climbs score and add up to the total; unbacked sends are LISTED under
//    "Not counted here" with their backing named, so a climber sees which climbs did not count and why.
{
  const L = (id, name, tier, sp) => ({ log_id: id, hidden: false, route_id: "r" + id, route_name: name, grade: "5.10a", area_name: "Probe Crag", date_climbed: "2026-11-20", tick_type: "Redpoint", tier, disc: "sport", raw_disc: "rock", sent: true, recent: true, classic: false, climb_ft: 30, send_pts: sp, onsight_pts: 0, route_key: "r" + id, day_key: "2026-11-20", peak_key: null });
  const rowsB = [L("a1", "Backed Arete", "confirmed", 43), L("a2", "Gps Groove", "gps", 36.35), L("a3", "Photo Flake", "photo", 0), L("a4", "Solo Slab", "self", 0)];
  let h; try { h = text(renderSheet({ userId: "u1", areaId: null, version: "", board: "points", disc: "all", name: "Ada", isMe: true, label: "Send points", total: "79", fmt: "79 pts" }, [[["rank_breakdown", "u1", null, "", null], rowsB]])); }
  catch (e) { fail("the Send points sheet threw: " + e.message.split("\n")[0]); h = ""; }
  /Backed Arete/.test(h) && /Gps Groove/.test(h) && /GPS recorded · ×1/.test(h) ? ok("the sheet lists the partner-confirmed and GPS climbs, each ×1") : fail("the backed climbs are missing from the sheet");
  /Not counted here/.test(h) && /Photo Flake/.test(h) && /Solo Slab/.test(h) && /Photo only · not counted here/.test(h) && /Self-logged · not counted here/.test(h) ? ok("unbacked sends are listed under Not counted here, with their backing named") : fail("the unbacked sends are not listed under Not counted here");
  const totalAt = h.indexOf("Total"), notAt = h.indexOf("Not counted here");
  /0 pts/.test(h.slice(notAt)) ? fail("a Not counted here row prints 0 pts like a scored line") : ok("Not counted here rows print no points value");
  totalAt > 0 && notAt > totalAt ? ok("the unbacked list sits below the Total, outside the sum") : fail("the unbacked list is inside the sum");
}
// 10. 0601: the sheet's Total and private line come from rank_breakdown()'s own summary row (hidden), one snapshot with
//     exact numerics -- not from the board's number on the phone. A private log is never sent (0599).
{
  const L = (id, name, sp, extra) => ({ log_id: id, hidden: false, route_id: "r" + id, route_name: name, grade: "5.10a", area_name: "Probe Crag", date_climbed: "2026-11-2" + id.slice(-1), tick_type: "Redpoint", tier: "gps", disc: "sport", raw_disc: "rock", sent: true, recent: true, classic: false, climb_ft: 30, send_pts: sp, onsight_pts: 0, route_key: "r" + id, day_key: "2026-11-2" + id.slice(-1), peak_key: null, summary: null, ...extra });
  const SUM = (summary) => ({ log_id: null, hidden: true, route_id: null, route_name: null, grade: null, area_name: null, date_climbed: null, tick_type: null, tier: null, disc: null, raw_disc: null, sent: null, recent: null, classic: null, climb_ft: null, send_pts: null, onsight_pts: null, route_key: null, day_key: null, peak_key: null, summary });
  const rowsV = [L("v1", "Open Arete", 43), L("v2", "Open Slab", 36.35)];
  const sheet = (board, summary, extra = {}, rows = rowsV) => text(renderSheet({ userId: "u3", areaId: null, version: "", board, disc: "all", name: "Mia", isMe: false, label: board, total: "100", fmt: "100 pts", suffix: "pts", ...extra }, [[["rank_breakdown", "u3", null, "", null], rows.concat([SUM(summary)])]]));
  const pts = sheet("points", { all: { points: { total: 107, vis: 79.35, priv: true } } });
  /Climbs they keep private add the rest/.test(pts) && /27\.7 pts/.test(pts) && /Total\s*107 pts/.test(pts) ? ok("Send points: private line = the server's total minus what the visible lines add (107 - 79.35 = 27.65, shown 27.7), Total 107") : fail("the points sheet does not take its Total and private line from the summary");
  /Total\s*100 pts/.test(pts) ? fail("the Total came from the tap's (stale) number, not the summary") : ok("a stale number from the tap (100) is not the Total; the summary's 107 is");
  const days = sheet("days", { all: { days: { total: 5, vis: 2, priv: true } } }, { fmt: "5 days · 12mo", suffix: "days · 12mo" });
  /3 more days they keep private/.test(days) ? ok("Days: 3 more days they keep private (summary 5, 2 visible)") : fail("Days' private line is not the summary's total minus vis");
  const none = sheet("points", { all: { points: { total: 79, vis: 79.35, priv: false } } });
  !/keep private/.test(none) ? ok("when the server says private logs add nothing, there is no private line (the board's rounding is not one)") : fail("a private line shows where the server says nothing is private");
  const mine = sheet("days", { all: { days: { total: 5, vis: 2, priv: true } } }, { isMe: true, name: "You" });
  /3 more days you keep private/.test(mine) && !/they keep private/.test(mine) ? ok("on your own sheet the line says you, not they") : fail("your own sheet speaks of they");
  const allPrivate = sheet("points", { all: { points: { total: 107, vis: 0, priv: true } } }, {}, []);
  /Climbs they keep private add the rest/.test(allPrivate) && !/No logged climb counts/.test(allPrivate) ? ok("an all-private climber's sheet shows what private climbs add, not that nothing counts") : fail("an all-private climber's sheet reads as an empty account");
  const old = sheet("points", undefined, { fmt: "79 pts" }, rowsV).replace(/undefined/g, "");
  !/keep private/.test(old) && /Total\s*79 pts/.test(old) ? ok("without a summary (a server before 0601) the sheet draws no private line and keeps the tap's Total") : fail("the sheet guesses a private line with no summary");
}

// A peak on the ridge says the total days and nothing else (owner 2026-12-24: "just say total days, not out of").
{
  const h = render({ ...base, rankBoard: "days", uid: "11111111-1111-1111-1111-111111111111", useDb: true }, seed);
  const ridge = (h.split("data-cm-rank-ridge")[1] || "").split(">Climber<")[0];
  />3 days</.test(ridge) && !/days out|12mo/.test(ridge) ? ok("a ridge peak reads '3 days', no 'out' and no period") : fail("a ridge peak does not read '3 days' alone");
}
console.log(failures ? `\nFAIL: ${failures}` : "\nok — Ranks renders in both populations");
process.exit(failures ? 1 : 0);
