#!/usr/bin/env node
// Census: a trip time written anywhere on a route (text, the trip plan's day hours, a way in's own hours)
// against the time TRIP PROFILE and Full trip time print for the same stretch (planTimes() at the app's
// default settings). Reads the nightly catalog snapshot, no database:
//   SNAP=<folder holding index.json + the parts>  OUT=<file>  node audits/trip-time-mentions/census.mjs
// A hit is a net, not a verdict: every one is READ before anything is researched (README.md).
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib";
import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { build } from "esbuild";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const j = p => JSON.stringify(path.join(ROOT, p));
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-triptime-")), "bundle.cjs");
await build({ stdin: { contents: `export { tripProfile } from ${j("lib/tripProfile.js")};export { planTimes } from ${j("lib/planTimes.js")};export { tripLegGeometry } from ${j("lib/tripLegs.js")};export { dbRouteToCamel } from ${j("lib/db-route-row.js")};`, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "silent" });
const A = createRequire(import.meta.url)(out);
const SNAP = process.env.SNAP || "snap";
const PLAN = process.env.PLAN ? new Map(JSON.parse(fs.readFileSync(process.env.PLAN, "utf8")).map(p => [p.id, p])) : null;
const patched = r => { const p = PLAN && PLAN.get(r.id); if (!p) return r; const n = { ...r, ...p.set }; for (const e of p.text_edits || []) if (typeof n[e.col] === "string") n[e.col] = n[e.col].replace(e.find, e.replace); return n; };
const ix = JSON.parse(fs.readFileSync(SNAP + "/index.json", "utf8"));
const W = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 0.5, couple: 2, few: 3 };
const N = "(\\d{1,2}(?:\\.\\d+)?|half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|a couple(?: of)?|a few)";
const RE = new RegExp("\\b" + N + "(\\s*(?:1/2|½))?(?:\\s*(?:-|–|—|to|or)\\s*(\\d{1,2}(?:\\.\\d+)?|two|three|four|five|six|seven|eight|nine|ten|twelve)(\\s*(?:1/2|½))?)?[\\s-]*(\\+)?\\s*(hours?|hrs?|h|minutes?|mins?)\\b(?!\\s*(?:of sleep|before|after sunrise|after sunset|drive|driving|of driving|by car|flight|ferry))", "gi");
const num = s => { s = s.toLowerCase().replace(/ of$/, ""); if (/^half/.test(s)) return 0.5; if (/^a couple/.test(s)) return 2; if (/^a few/.test(s)) return 3; return W[s] ?? +s; };
const TOTAL = /car[- ]to[- ]car|c2c|round[- ]?trip|trailhead[- ]to[- ]trailhead|door to door|return trip/i;
const SUMDAY = /summit day|camp[- ]to[- ]camp|from (?:high |base |the )?camp|from the (?:hut|bivy|lake)|round trip from/i;
const WHOLEAPP = /approach (?:takes|is|runs|of|time)|(?:hours?|hrs?|minutes?|mins?)\W+(?:approach|hike in|walk in)|car[- ]to[- ]base|trailhead to (?:the )?base|(?:reach|to) the base|allow .{0,30}approach|approach:/i;
const WHOLEDESC = /descent (?:takes|is|runs|time)|(?:hours?|hrs?)\W+descent|back to the (?:car|trailhead)|summit to (?:the )?(?:car|trailhead)|allow .{0,30}descent/i;
const APP = /approach|hike in|walk in|walk-in|to the base|to (?:high |base |the )?camp|from the (?:car|trailhead|parking|road)|to the (?:start|lake|col|saddle|notch|glacier|hut)|trail(?:head)? to/i;
const DESC = /descen[dt]|back to the (?:car|trailhead|parking)|walk[- ]out|hike[- ]out|return|way down|downclimb|rappel/i;
const CLIMB = /to the summit|summit (?:day|push)|on route|the climb|climbing|the route (?:takes|goes)|base to|camp to/i;
const DRIVE = /driv|drive|by car|road|miles of (?:dirt|gravel)|ferry|flight|shuttle|boat|bus\b|gondola|tram/i;
const NOT = /every|per hour|an hour before|hours? before|hours? after|ago|old|wait|dry|drying|after rain|sun (?:hits|leaves|arrives)|shade|closed|open|limit|parking|permit|reservation|forecast|window|sleep|rest|break|daylight|earlier|later|early|late(?:r)? than|ahead|behind|faster|slower|save|adds?\b|extra|longer|shorter|more\b|less\b/i;
const clamp = s => s.replace(/\s+/g, " ").trim();
const strs = (v, acc = []) => { if (typeof v === "string") acc.push(v); else if (Array.isArray(v)) v.forEach(x => strs(x, acc)); else if (v && typeof v === "object") Object.values(v).forEach(x => strs(x, acc)); return acc; };
const COLS = ["overview", "description", "beta", "approach", "approach_logistics", "descent_text", "descent", "commitment", "pro_tips", "turnaround", "bivy", "crux", "bail"];
const hits = [], den = { routes: 0, timed: 0, withMention: 0 }, S = { legsVsTotal: [], planVsTrip: [], variantVsApproach: [] };
const hoursNum = h => { if (h == null || h === "") return null; const m = String(h).match(/(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?/); return m ? [+m[1], m[2] ? +m[2] : +m[1]] : null; };
const off = (lo, hi, shown, f = 1.5) => shown > 0 && (shown > hi * f || shown < lo / f) && Math.abs(shown - (shown > hi ? hi : lo)) >= 0.75;
for (const v of Object.values(ix.states)) for (const p of v.parts) {
  const part = JSON.parse(zlib.gunzipSync(fs.readFileSync(SNAP + "/" + p.file)));
  for (const r0 of part.routes) { const r = patched(r0);
    den.routes++;
    let R, P; try { R = A.dbRouteToCamel(r); P = A.planTimes(R); } catch { continue; }
    if (!P.anyTimed) continue; den.timed++;
    const whole = !!P.publishedIsWholeDay;
    const shown = { approach: P.approachTimed && !whole ? P.hikeH : 0, descent: P.descentTimed && !whole ? P.downH : 0, total: P.tripH, climb: P.climbTimed ? P.techH : 0, up: P.totalH };
    const base = { id: r.id, state: part.state, name: r.name, discipline: r.discipline, stored: r.timing || null, shown: Object.fromEntries(Object.entries(shown).map(([k, x]) => [k, Math.round(x * 10) / 10])), wholeDay: !!P.publishedIsWholeDay, legsStored: !!P.legsStored };
    // structured 1: stored legs against the stored total
    const tm = r.timing;
    if (tm && tm.totalHrs != null && tm.approachTimeHrs != null && tm.summitTimeHrs != null && tm.descentTimeHrs != null) { const s = tm.approachTimeHrs + tm.summitTimeHrs + tm.descentTimeHrs; if (Math.abs(s - tm.totalHrs) > Math.max(1, tm.totalHrs * 0.15)) S.legsVsTotal.push({ ...base, legs: s }); }
    // structured 2: the trip plan's day hours against Full trip time
    const days = r.itinerary && Array.isArray(r.itinerary.days) ? r.itinerary.days : [];
    const dh = days.map(d => hoursNum(d && d.hours)); if (days.length && dh.every(Boolean)) { const lo = dh.reduce((a, x) => a + x[0], 0), hi = dh.reduce((a, x) => a + x[1], 0); if (off(lo, hi, P.tripH, 1.25)) S.planVsTrip.push({ ...base, planHrs: [lo, hi], days: days.length }); }
    // structured 3: a way in's own hours against the Approach tile
    const av = Array.isArray(r.approach_variants) ? r.approach_variants : []; for (const x of av) { const h = hoursNum(x && x.hours); if (h && shown.approach > 0 && (x.primary || x.isDefault || av.length === 1) && off(h[0], h[1], shown.approach, 1.25)) S.variantVsApproach.push({ ...base, variant: x.name, hours: x.hours }); }
    // prose
    let any = false;
    const texts = COLS.flatMap(k => strs(r[k]).map(t => [k, t])).concat(strs((r.itinerary || {}).totalNote).map(t => ["itinerary.totalNote", t]), strs(av.map(x => [x.notes, x.whyThisWay])).map(t => ["approach_variants", t]), strs((r.waypoints || []).map(w => [w.note, w.directions])).map(t => ["waypoints", t]));
    for (const [col, t] of texts) for (const sent of t.split(/(?<=[.!?;])\s+|\n+/)) { RE.lastIndex = 0; let m;
      while ((m = RE.exec(sent))) { if (/^(a|an)$/i.test(m[1]) && !/hour/i.test(m[6])) continue;
        let lo = num(m[1]) + (m[2] ? 0.5 : 0), hi = m[3] ? num(m[3]) + (m[4] ? 0.5 : 0) : lo; if (!(lo >= 0) || !(hi >= 0)) continue; if (/^m/i.test(m[6])) { lo /= 60; hi /= 60; } if (hi < lo) hi = lo;
        const near = sent.slice(Math.max(0, m.index - 90), m.index + m[0].length + 70);
        if (DRIVE.test(near) && !/approach|hike|walk/i.test(near)) continue;
        const tight = sent.slice(Math.max(0, m.index - 45), m.index + m[0].length + 30); if (NOT.test(tight)) continue;
        const fromCamp = SUMDAY.test(near);
        let kind = fromCamp ? "summitday" : TOTAL.test(near) ? "total" : DESC.test(near) ? "descent" : APP.test(near) ? "approach" : CLIMB.test(near) ? "climb" : col === "descent_text" || col === "descent" ? "descent" : /^approach/.test(col) ? "approach" : null;
        if (!kind) continue; any = true;
        if (kind === "summitday") { const cands = [tm && tm.summitTimeHrs, ...dh.filter(Boolean).map(x => x[1]), days.length <= 1 ? P.tripH : null].filter(x => x > 0); if (cands.length && cands.every(c => off(lo, hi, c, 1.4))) hits.push({ ...base, col, kind, said: m[0], lo, hi, shownHrs: cands.map(c => Math.round(c * 10) / 10).join("/"), sentence: clamp(sent).slice(0, 420) }); continue; }
        const sh = shown[kind]; if (!(sh > 0)) continue;
        // a leg figure can be a PART of the leg, so only a mention LONGER than the whole leg, or a total far off either way, is a hit
        const wholeLeg = (kind === "approach" && WHOLEAPP.test(near)) || (kind === "descent" && WHOLEDESC.test(near));
        const bad = kind === "total" ? (days.length <= 1 || lo > sh) && off(lo, hi, sh, 1.4) : wholeLeg ? off(lo, hi, sh, 1.5) : (lo > sh * 1.5 && lo - sh >= 0.75);
        if (bad) hits.push({ ...base, col, kind, said: m[0], lo, hi, shownHrs: Math.round(sh * 10) / 10, sentence: clamp(sent).slice(0, 420) });
      } }
    if (days.length) for (const [col, t] of texts) { const DR = /\b(\d|one|two|three|four|five|six|seven)(?:\s*(?:-|–|to|or)\s*(\d|two|three|four|five|six|seven))?[\s-]+days?\b(?!\s*(?:before|after|ahead|in advance|of (?:rain|food|good)|earlier|later|old|ago))/gi; let m; while ((m = DR.exec(t))) { const near = t.slice(Math.max(0, m.index - 70), m.index + m[0].length + 50); if (!/trip|car[- ]to[- ]car|allow|plan|budget|most parties|usually|typically|done (?:in|as)|climbed (?:in|as)|outing|itinerary/i.test(near) || /extra|another|more|weather|rest|layover|permit|window|forecast|within|advance|first|last/i.test(near)) continue; const lo = num(m[1]), hi = m[2] ? num(m[2]) : lo; any = true; if (days.length < lo || days.length > hi) hits.push({ ...base, col, kind: "days", said: m[0], lo, hi, shownHrs: days.length + " day plan", sentence: clamp(near) }); } }
    if (any) den.withMention++;
  }
}
const byRoute = new Map(); for (const h of hits) { if (!byRoute.has(h.id)) byRoute.set(h.id, { id: h.id, state: h.state, name: h.name, discipline: h.discipline, stored: h.stored, shown: h.shown, wholeDay: h.wholeDay, legsStored: h.legsStored, mentions: [] }); byRoute.get(h.id).mentions.push({ col: h.col, kind: h.kind, said: h.said, shownHrs: h.shownHrs, sentence: h.sentence }); }
console.log("denominators", den, "prose hits", hits.length, "routes", byRoute.size, "by kind", hits.reduce((a, h) => (a[h.kind] = (a[h.kind] || 0) + 1, a), {}));
for (const k of Object.keys(S)) console.log(k, S[k].length);
fs.writeFileSync(process.env.OUT || "trip-time-census.json", JSON.stringify({ den, prose: [...byRoute.values()], ...S }, null, 1));
