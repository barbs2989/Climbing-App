// One-off, LIVE: does production score Ranks the 0568 way, and does "How N points add up" (0599/0600) agree with the
// board? Signs in as a throwaway fixture account (scripts/lib/ui-fixture.mjs, service key; deleted at the end), reads
// leaderboard('overall') through the API exactly as the app does, then rank_breakdown() for every climber that board
// returns, and checks:
//   0. no private log is sent: every hidden row is the one summary row (0599/0600);
//   1. the summary's TOTAL is the board's own number, for every climber: Send points, Onsight points, Days 1yr;
//   2. the summary's VIS is what the sent lines add (best Send points per route, onsight points, distinct recent days),
//      so the sheet's private line (total - vis) is exact for every climber, private logs or not;
//   4. NO self-logged or photo-only log scores Send or Onsight points (0568's rule) -- among the logs sent;
//   5. stats carry one set ('all'), no 'backed' half, and no Logged / Total sends standing keys.
// The board is what leaderboard('overall') returns to a fresh account: the union of every board's top 100, without
// anyone hidden from or blocking it. Prints counts only: no names, no ids.
//   node scripts/oneoff/probe-ranks-live-0568.mjs
import { createFixture } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, anonKey } from "../lib/supabase-env.mjs";

let fails = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) fails++; };
const fixture = await createFixture(() => {});
try {
  const tok = fixture.session.access_token;
  const rpc = async (fn, body) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: anonKey(), Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${fn}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  const rows = await rpc("leaderboard", { p_scope: "overall" });
  const me = rows.find((r) => r.is_me);
  ok(rows.length > 1, `leaderboard('overall') returns ${rows.length} climbers`);
  ok(rows.every((r) => r.stats == null || (!("backed" in r.stats) && !(r.stats.all && "backed" in r.stats.all))), "5: no row carries a 'backed' stats set");
  const sd = (me && me.stats && me.stats.standing) || {};
  ok(Object.keys(sd).length > 0 && !Object.keys(sd).some((k) => /^backed\||\|(active|sendsLife)$/.test(k)), `5: standing keys are all|type|board only, no Logged or Total sends (${Object.keys(sd).length} keys)`);

  let n = 0, errors = 0, leaked = 0, noSummary = 0, totals = 0, viss = 0, withPrivate = 0;
  let unbackedScoring = 0, unbacked = 0, backedSends = 0;
  const bad = [];
  for (const r of rows) {
    if (!r.stats || !r.stats.all) continue;
    n++;
    let bd;
    try { bd = await rpc("rank_breakdown", { p_user: r.user_id }); }
    catch (e) { errors++; console.log("        a climber's breakdown failed: " + e.message.slice(0, 120)); continue; }
    leaked += bd.filter((x) => x.hidden && !x.summary).length;
    const sumRow = bd.find((x) => x.hidden && x.summary);
    const lines = bd.filter((x) => !x.hidden);
    unbackedScoring += lines.filter((x) => (x.tier === "self" || x.tier === "photo") && (+x.send_pts > 0 || +x.onsight_pts > 0)).length;
    unbacked += lines.filter((x) => x.tier === "self" || x.tier === "photo").length;
    backedSends += lines.filter((x) => (x.tier === "confirmed" || x.tier === "gps") && x.sent).length;
    if (!sumRow) { noSummary++; continue; }
    const S = sumRow.summary.all || {}, s = r.stats.all;
    // 1: total = the board's own number
    const rowPts = Number((s.points || {}).all || 0), rowOs = Number((s.onsightPts || {}).rock || 0) + Number((s.onsightPts || {}).bouldering || 0), rowDays = Number(s.daysYr || 0);
    const t1 = Number(S.points.total) === rowPts && Number(S.onsight.total) === rowOs && Number(S.days.total) === rowDays;
    if (t1) totals++; else bad.push(`total: pts ${S.points.total}/${rowPts}, onsight ${S.onsight.total}/${rowOs}, days ${S.days.total}/${rowDays}`);
    // 2: vis = what the sent lines add
    const best = new Map(); lines.filter((x) => x.sent).forEach((x) => { const v = +x.send_pts; if (!best.has(x.route_key) || v > best.get(x.route_key)) best.set(x.route_key, v); });
    const visPts = [...best.values()].reduce((a, b) => a + b, 0), visOs = lines.reduce((a, x) => a + Number(x.onsight_pts || 0), 0);
    const visDays = new Set(lines.filter((x) => x.recent).map((x) => x.day_key)).size;
    const t2 = Math.abs(Number(S.points.vis) - visPts) < 1e-6 && Math.abs(Number(S.onsight.vis) - visOs) < 1e-6 && Number(S.days.vis) === visDays;
    if (t2) viss++; else bad.push(`vis: pts ${S.points.vis}/${visPts}, onsight ${S.onsight.vis}/${visOs}, days ${S.days.vis}/${visDays}`);
    if (S.points.priv || S.days.priv || S.onsight.priv) withPrivate++;
  }
  bad.forEach((b) => console.log("        " + b));
  ok(errors === 0, `every breakdown read (${errors} of ${n} failed)`);
  ok(leaked === 0 && noSummary === 0, `0: no private log is sent; every breakdown has its one summary row (${leaked} leaked rows, ${noSummary} without a summary)`);
  ok(n > 0 && totals === n - errors, `1: the summary's total is the board's own number for ${totals} of ${n - errors} climbers (Send points, Onsight, Days)`);
  ok(viss === n - errors, `2: the summary's vis is what the sent lines add for ${viss} of ${n - errors} (${withPrivate} of them keep private logs that add something)`);
  ok(unbackedScoring === 0, `4: ${unbackedScoring} self-logged or photo-only logs score points (of ${unbacked} such logs sent; ${backedSends} backed sends)`);
} catch (e) {
  ok(false, "threw: " + e.message);
} finally {
  const leakedRows = await fixture.cleanup().catch((e) => [`cleanup threw: ${e.message}`]);
  if (leakedRows && leakedRows.length) { fails++; console.log("  FAIL  cleanup left rows in production: " + leakedRows.join("; ") + " (run sweepOrphans)"); }
}
console.log(fails ? `\nprobe-ranks-live-0568: ${fails} failed.` : "\nprobe-ranks-live-0568: all ok");
process.exit(fails ? 1 : 0);
