// One-off, LIVE: does production score Ranks the 0568 way? Signs in as a throwaway fixture account
// (scripts/lib/ui-fixture.mjs, service key; deleted at the end), reads leaderboard('overall') through the
// API exactly as the app does, then rank_breakdown() for every climber that board returns, and checks:
//   1. each row's Send points = the sum of the best scoring log per route in their breakdown;
//   2. each row's Onsight points (rock + bouldering) = the sum of their breakdown's onsight lines (±1, rounding);
//   3. each row's Days 1yr = the distinct recent days in their breakdown;
//   4. NO self-logged or photo-only log scores Send or Onsight points (0568's rule) -- every climber;
//   5. stats carry one set ('all'), no 'backed' half, and no Logged / Total sends standing keys.
// Every climber is compared, those who keep SOME logs private included: since 0596 a route, day or summit with both
// visible and hidden logs shares ONE salted key, its points on the private logs, so the breakdown adds up exactly
// (before 0596 such a climber's sheet over-counted, and this probe had to skip them). The board is what leaderboard('overall') returns to a fresh account:
// the union of every board's top 100, without anyone hidden from or blocking it.
// Prints counts only: no names, no ids.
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

  let n = 0, compared = 0, pts = 0, os = 0, days = 0, mixedCompared = 0, errors = 0;
  let unbackedScoring = 0, unbacked = 0, backedSends = 0, withPts = 0;
  for (const r of rows) {
    if (!r.stats || !r.stats.all) continue;
    n++;
    let bd;
    try { bd = await rpc("rank_breakdown", { p_user: r.user_id }); }
    catch (e) { errors++; console.log("        a climber's breakdown failed: " + e.message.slice(0, 120)); continue; }
    const s = r.stats.all;
    // 4: every climber, hidden lines included (tier and points are returned for hidden lines too)
    unbackedScoring += bd.filter((x) => (x.tier === "self" || x.tier === "photo") && (+x.send_pts > 0 || +x.onsight_pts > 0)).length;
    unbacked += bd.filter((x) => x.tier === "self" || x.tier === "photo").length;
    backedSends += bd.filter((x) => (x.tier === "confirmed" || x.tier === "gps") && x.sent).length;
    const rowPts = Number((s.points || {}).all || 0);
    if (rowPts > 0) withPts++;
    if (bd.some((x) => x.hidden) && bd.some((x) => !x.hidden)) mixedCompared++;
    compared++;
    const best = new Map();
    bd.filter((x) => x.sent).forEach((x) => { const v = +x.send_pts; if (!best.has(x.route_key) || v > best.get(x.route_key)) best.set(x.route_key, v); });
    const bdPts = Math.round([...best.values()].reduce((a, b) => a + b, 0));
    if (bdPts === rowPts) pts++; else console.log(`        a row's Send points ${rowPts} vs breakdown ${bdPts}`);
    const rowOs = Number((s.onsightPts || {}).rock || 0) + Number((s.onsightPts || {}).bouldering || 0);
    const bdOs = bd.reduce((a, x) => a + Number(x.onsight_pts || 0), 0);
    if (Math.abs(rowOs - Math.round(bdOs)) <= 1) os++; else console.log(`        a row's Onsight points ${rowOs} vs breakdown ${bdOs.toFixed(1)}`);
    const bdDays = new Set(bd.filter((x) => x.recent && x.day_key).map((x) => x.day_key)).size; // 0597: a private log on an open day has no key
    if (bdDays === Number(s.daysYr || 0)) days++; else console.log(`        a row's Days ${s.daysYr} vs breakdown ${bdDays}`);
  }
  ok(errors === 0, `every breakdown read (${errors} of ${n} failed)`);
  ok(compared > 0 && compared === n - errors, `${compared} of ${n} climbers compared (${mixedCompared} of them mix visible and private logs for this account)`);
  ok(pts === compared, `1: Send points equal the breakdown's sum for ${pts} of ${compared}`);
  ok(os === compared, `2: Onsight points equal the breakdown's sum for ${os} of ${compared}`);
  ok(days === compared, `3: Days 1yr equals the breakdown's distinct days for ${days} of ${compared}`);
  ok(unbackedScoring === 0, `4: ${unbackedScoring} self-logged or photo-only logs score points (of ${unbacked} such logs, all ${n - errors} climbers; ${backedSends} backed sends, ${withPts} climbers with Send points)`);
} catch (e) {
  ok(false, "threw: " + e.message);
} finally {
  const leaked = await fixture.cleanup().catch((e) => [`cleanup threw: ${e.message}`]);
  if (leaked && leaked.length) { fails++; console.log("  FAIL  cleanup left rows in production: " + leaked.join("; ") + " (run sweepOrphans)"); }
}
console.log(fails ? `\nprobe-ranks-live-0568: ${fails} failed.` : "\nprobe-ranks-live-0568: all ok");
process.exit(fails ? 1 : 0);
