import { useState } from "react";
import { C, CAT, challengeStats } from "../../ClimbMatchCore.jsx";
import { shortGrade } from "../../lib/grade.js";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";
import CountUp from "./CountUp.tsx";
import type { ChallengeLog, ChallengesProps } from "./Challenges.tsx";
import { FONT_DISPLAY } from "../../lib/fonts.js";

/** One challenge: progress toward a target. */
interface ChallengeRow { group: string; icon: string; label: string; cur: number; tgt: number; col: string; /** A yes-or-no goal: reads "Not yet" rather than 0 / 1. */ binary?: boolean; /** The last tier of a ladder already passed. */ past?: number }
/** The order the groups are drawn in. */
const CH_GROUPS = ["Volume", "Disciplines", "Grade", "Style", "Places & people", "Community"];
/** How many of the nearest challenges show while the full list is closed. */
const NEAREST = 3;
/** What the open list shows and how it is ordered: a view preference, kept while the app is open so it survives leaving the tab. */
let _show = "all", _sort = "group";
const SORTS: ReadonlyArray<readonly [string, string]> = [["group", "By group"], ["near", "Closest to done"], ["name", "Name (A to Z)"]];
const statusOf = (r: { cur: number; tgt: number }) => r.cur >= r.tgt ? "done" : r.cur > 0 ? "going" : "new";
const nearFirst = (a: { cur: number; tgt: number }, b: { cur: number; tgt: number }) => (a.cur >= a.tgt ? 1 : 0) - (b.cur >= b.tgt ? 1 : 0) || b.cur / b.tgt - a.cur / a.tgt;
/** A grade LEVEL for the pyramid: the whole number of a grade_num (lib/grade.js), as the discipline writes it. */
function gradeLevel(disc: string, n: number): string { return disc === "bouldering" ? (n < 0 ? "VB" : "V" + n) : disc === "ice" ? "WI" + n : disc === "mixed" ? "M" + n : "5." + n; }

/** Months in a row with a log, ending this month or last. */
function monthStreak(logs: ReadonlyArray<ChallengeLog>): number {
  const has = new Set(logs.map(l => (l.date || "").slice(0, 7)).filter(Boolean));
  const now = new Date();
  const key = (back: number) => { const d = new Date(now.getFullYear(), now.getMonth() - back, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  let back = has.has(key(0)) ? 0 : 1, n = 0;
  while (has.has(key(back))) { n++; back++; }
  return n;
}

/** A LADDER shows its next tier not yet reached; with every tier reached, the top one, done. */
function ladder(group: string, icon: string, steps: number[], cur: number, label: (t: number) => string, col: string): ChallengeRow {
  const tgt = steps.find(s => cur < s) ?? steps[steps.length - 1];
  return { group, icon, label: label(tgt), cur, tgt, col, past: cur < tgt ? steps.filter(s => s <= cur).pop() : undefined };
}

type YearChallengesProps = Pick<ChallengesProps, "logs" | "condReports" | "givenVouches" | "routeById"> & { mine: boolean };

/* THIS YEAR (owner 2026-11-23): every log-derived count is of logs dated this calendar year, and starts again on January 1 -- the way
   climbers set goals ("300 pitches this year"). The badges count all time. `life` decides which rows a climber sees (a boulderer is
   never set an ice goal); `prior` is everything before this year, which a new hardest grade, crag or partner must beat.
   Another climber's logs reach a profile sheet without their partners, tags or write-up (resumeLogs leaves them out rather than guess),
   so the rows that count those are yours alone: theirs would read 0 whatever they did. */
function buildRows({ mine, logs, condReports, givenVouches, routeById }: YearChallengesProps, yr: string): ChallengeRow[] {
  const st = challengeStats(logs, routeById, { year: yr }), life = challengeStats(logs, routeById), prior = challengeStats(logs, routeById, { before: yr });
  const lc = (k: "sport" | "trad" | "toprope") => String(CAT[k].label).toLowerCase();
  const n1k = (t: number) => t === 1000 ? "1,000" : String(t);
  const freshOf = (now: string[], before: string[]) => { const b = new Set(before); return now.filter(x => !b.has(x)).length; };
  const inYear = logs.filter(l => String(l.date || "").slice(0, 4) === yr);
  const routesOf = (ls: ReadonlyArray<{ routeId?: string | number | null }>) => new Set(ls.map(l => l.routeId)).size;
  const roped = life.pitches > 0;
  const rows: Array<ChallengeRow | false> = [];

  const vol = (icon: string, steps: number[], cur: number, label: (t: number) => string, col: string) => ladder("Volume", icon, steps, cur, label, col);
  rows.push(
    vol("doc", [25, 50, 100, 200], st.climbs, t => "Log " + t + " climbs", C.blue),
    roped && vol("link", [100, 300, 500, 1000], st.pitches, t => "Climb " + n1k(t) + " pitches", C.teal),
    roped && vol("link", [5, 10, 20, 30], st.dayPitches, t => "Climb " + t + " pitches in one day", C.teal),
    !!life.fams.bouldering && vol("rock", [5, 10, 20], st.dayProblems, t => "Send " + t + " different problems in one day", C.teal),
    vol("calendar", [25, 50, 100], st.days, t => "Climb on " + t + " different days", C.teal),
    vol("calendar", [10, 20, 40], st.weekends, t => "Climb on " + t + " different weekends", C.teal),
    vol("calendar", [6, 9, 12], st.months, t => t === 12 ? "Climb in every month of the year" : "Climb in " + t + " different months", C.teal),
    vol("snowflake", [5, 10, 25], st.winterDays, t => "Climb on " + t + " winter days (December to February)", C.blue),
  );

  /* A discipline row appears once the climber has logged that discipline, ever. */
  const FAM_ROWS: Array<[string, string, number[], (t: number) => string, number?]> = [
    ["sport", "award", [25, 50, 100], t => "Send " + t + " different " + lc("sport") + " routes"],
    ["trad", "award", [25, 50, 100], t => "Send " + t + " different " + lc("trad") + " routes"],
    ["toprope", "award", [25, 50, 100], t => "Climb " + t + " different " + lc("toprope") + " routes"],
    ["bouldering", "target", [50, 100, 250], t => "Send " + t + " different problems"],
    ["icemixed", "snowflake", [10, 25], t => "Climb " + t + " different ice or mixed routes"],
    ["aid", "link", [3, 5, 10], t => "Climb " + t + " different aid routes"],
    ["summit", "mountain", [5, 10, 25], t => "Summit " + t + " different alpine, mountaineering or scrambling routes"],
    ["multipitch", "flag", [5, 10, 25], t => "Climb " + t + " different multipitch routes", st.multipitch],
    ["multipitch", "flag", [3, 5, 10], t => "Climb " + t + " different routes of 5 or more pitches", st.long],
  ];
  rows.push(ladder("Disciplines", "log", [25, 50, 100], st.routes, t => "Send " + t + " different climbs, any discipline", C.blue));
  rows.push(ladder("Disciplines", "explore", [3, 4, 5], st.discs, t => "Send in " + t + " different disciplines", C.blue));
  FAM_ROWS.forEach(([fam, icon, steps, label, cur]) => { if (life.fams[fam]) rows.push(ladder("Disciplines", icon, steps, cur ?? (st.by[fam] || 0), label, C.green)); });

  /* GRADE, per graded discipline climbed: a NEW HARDEST grade beats the best before this year (drawn once there is one), and a PYRAMID
     under this year's top grade asks 1 at it, 2 one level down, 4 two down. */
  ["sport", "trad", "toprope", "bouldering", "ice", "mixed"].forEach(d => {
    if (!life.sends[d]) return;
    const name = d === "bouldering" ? "boulder" : d === "toprope" ? lc("toprope") : d;
    const pb = prior.best[d], yb = st.best[d];
    if (pb) {
      const beat = !!yb && yb.n > pb.n;
      rows.push({ group: "Grade", icon: "star", label: beat ? "New hardest " + name + " grade: " + shortGrade(yb.grade) : "New hardest " + name + " grade: send harder than " + shortGrade(pb.grade), cur: beat ? 1 : 0, tgt: 1, col: C.amber, binary: true });
    }
    if (yb && !(d === "bouldering" && Math.floor(yb.n) < 2)) {
      const top = Math.floor(yb.n), lv = [top, top - 1, top - 2], need = [1, 2, 4];
      const had = lv.map(v => (st.sends[d] || []).filter(x => Math.floor(x.n) === v).length);
      rows.push({ group: "Grade", icon: "chart", label: name.charAt(0).toUpperCase() + name.slice(1) + " pyramid: " + lv.map((v, i) => need[i] + " at " + gradeLevel(d, v)).join(", "), cur: had.reduce((a, h, i) => a + Math.min(h, need[i]), 0), tgt: 7, col: C.teal });
    }
  });

  const style = (icon: string, steps: number[], cur: number, label: (t: number) => string) => ladder("Style", icon, steps, cur, label, C.amber);
  rows.push(
    style("star", [5, 10, 25, 50], st.onsights, t => "Onsight or flash " + t + " different climbs"),
    roped && style("flag", [10, 25, 50, 100], st.led, t => "Lead " + t + " different routes"),
    /* Drawn once there is a climb to go back for. */
    (life.unfinished > 0 || st.comebacks > 0) && style("target", [1, 3, 5, 10], st.comebacks, t => t === 1 ? "Go back and finish a climb you didn’t finish before" : "Go back and finish " + t + " climbs you didn’t finish before"),
    style("award", [5, 10, 25], st.classics, t => "Send " + t + " state classics or Fifty Classics"),
    style("search", [10, 20, 26], st.letters, t => t === 26 ? "Send a climb for every letter, A to Z" : "Send climbs starting with " + t + " different letters"),
  );

  const place = (icon: string, steps: number[], cur: number, label: (t: number) => string, col: string) => ladder("Places & people", icon, steps, cur, label, col);
  rows.push(
    place("pin", [5, 10, 25], st.areas, t => "Climb at " + t + " different crags or areas", C.teal),
    place("explore", [3, 5, 10], freshOf(st.areaIds, prior.areaIds), t => "Climb at " + t + " crags or areas for the first time", C.teal),
    place("map", [3, 5, 10], st.states, t => "Climb in " + t + " states or provinces", C.teal),
    mine && place("partners", [5, 10, 25], st.partners, t => "Climb with " + t + " different partners", C.blue),
    mine && place("partners", [1, 3, 5], freshOf(st.partnerIds, prior.partnerIds), t => t === 1 ? "Climb with someone new" : "Climb with " + t + " new partners", C.blue),
  );

  const community = (icon: string, steps: number[], cur: number, label: (t: number) => string, col: string) => ladder("Community", icon, steps, cur, label, col);
  /* Conditions are logged two ways: on a climb (its tags or write-up) and as a "Conditions only" report, which App keeps in condReports, not logs -- so the row counts both. */
  if (mine) rows.push(
    community("snowflake", [5, 10, 25], routesOf(inYear.filter(l => l.text || (l.condTags && l.condTags.length)).concat((condReports || []).filter(l => String(l.date || "").slice(0, 4) === yr))), t => "Log conditions on " + t + " routes", C.teal),
    community("doc", [5, 10, 25], routesOf(inYear.filter(l => String(l.text || "").trim())), t => "Write a trip report on " + t + " climbs", C.teal),
    community("camera", [5, 10, 25], routesOf(inYear.filter(l => Array.isArray(l.photos) && l.photos.length > 0)), t => "Add photos to " + t + " climbs", C.teal),
    givenVouches != null && community("partners", [5, 10, 25], /* a vouch that is not showing (its climb is gone, or the team removed or holds it) is not one given, as the profile counts them (vouch audit, 2026-12-25) */ givenVouches.filter(v => { const g = v as { date?: string | null; needsClimb?: boolean; removed?: boolean; held?: boolean } | null; return !!g && !g.needsClimb && !g.removed && !g.held && String(g.date || "").slice(0, 4) === yr; }).length, t => "Vouch for " + t + " partners", C.green),
  );
  return rows.filter((r): r is ChallengeRow => !!r);
}

function Row({ c }: { c: ChallengeRow }) {
  const cpl = c.cur >= c.tgt, pct = Math.min(100, Math.round(c.cur / c.tgt * 100));
  return <div data-challenge-row="" style={{ borderBottom: "1px solid " + (cpl ? c.col : C.borderLight), padding: "12px 0" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
      <span style={{ display: "inline-flex" }}><ActionIcon name={c.icon} size={16} color={c.col}/></span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: C.text }}>{c.label}</span>
      <span style={{ fontSize: 12, fontWeight: 700, color: cpl ? c.col : C.textMuted, whiteSpace: "nowrap" }}>{cpl ? "✓ Done" : c.binary ? "Not yet" : c.cur + " / " + c.tgt}</span>
    </div>
    {/* A ladder moves its goal on, so the tier just reached is said here; else the 25th climb only turned "24 / 25" into "25 / 50". */}
    {c.past ? <div style={{ fontSize: 12, fontWeight: 600, color: c.col, margin: "-4px 0 8px 28px" }}>{"✓ " + c.past.toLocaleString("en-US") + " reached"}</div> : null}
    <div style={{ height: 8, background: C.surface, borderRadius: 5, overflow: "hidden" }}><div style={{ width: Math.max(pct, 3) + "%", height: "100%", background: c.col, borderRadius: 4 }}/></div>
  </div>;
}

/**
 * This year's challenges: a dropdown over the full list, by group (owner 2026-12-25: "for the full list of challenges have that be a
 * dropdown"). Closed, it shows the few nearest to done. The heading, with the year, is the caller's one heading row.
 */
export default function YearChallenges(props: YearChallengesProps) {
  const [open, setOpen] = useState(false);
  const [show, setShowV] = useState(_show), [sort, setSortV] = useState(_sort);
  const setShow = (v: string) => { _show = v; setShowV(v); }, setSort = (v: string) => { _sort = v; setSortV(v); };
  const yr = String(new Date().getFullYear());
  const rows = buildRows(props, yr), streak = monthStreak(props.logs);
  const done = rows.filter(r => r.cur >= r.tgt).length;
  /* Nearest first; the sort is stable, so with nothing logged this is the first few in the list's own order. */
  const near = rows.filter(r => r.cur < r.tgt).sort((a, b) => b.cur / b.tgt - a.cur / a.tgt).slice(0, NEAREST);
  /* SHOW AND SORT (owner 2026-12-25: "sorting and viewing"): the open list ran to forty rows in one fixed order. A chip is offered only
     when it has rows, so no pick can empty the list; a pick that has since emptied falls back to All. */
  const counts: Record<string, number> = { all: rows.length, going: 0, new: 0, done: 0 };
  rows.forEach(r => { counts[statusOf(r)]++; });
  const SHOWS = ([["all", "All"], ["going", "In progress"], ["new", "Not started"], ["done", "Done"]] as const).filter(o => counts[o[0]] > 0);
  const showOn = counts[show] > 0 ? show : "all";
  const shown = rows.filter(r => showOn === "all" || statusOf(r) === showOn);
  const flat = sort === "near" ? shown.slice().sort(nearFirst) : sort === "name" ? shown.slice().sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })) : null;
  const field = { minWidth: 0, height: 44, boxSizing: "border-box" as const, borderRadius: 12, border: "1px solid " + C.field, background: C.surface, color: C.text, fontFamily: "inherit" };
  const sub = { fontSize: 12, fontWeight: 700, color: C.label, textTransform: "uppercase", letterSpacing: 0.4, margin: "4px 2px 8px" } as const;
  return <div style={{ marginBottom: 12 }}>
    {streak >= 2 ? <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: C.amberBg, border: "1px solid " + C.amber, borderRadius: 20, padding: "8px 12px", marginBottom: 12, fontSize: 13, fontWeight: 700, color: C.amber }}><span><CountUp value={streak}/>-mo logging streak</span></div> : null}
    <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, margin: "0 2px 12px" }}>{"Challenges count " + yr + " and start again on January 1. Lists and badges count all time."}</div>
    <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%", minHeight: 44, boxSizing: "border-box", marginBottom: 12, padding: "8px 12px", background: C.surface, border: "1px solid " + C.border, borderRadius: 12, color: C.text, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
      <span>{"All challenges · " + done + " of " + rows.length + " done"}</span><Chevron size={14} color={C.textMuted} open={open}/>
    </button>
    {open ? <>
      <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, fontSize: 13, fontWeight: 700, color: C.textSub }}>Sort
        <select aria-label="Sort challenges" value={sort} onChange={e => setSort(e.target.value)} style={{ ...field, flex: 1, padding: "0 12px", fontSize: 13, cursor: "pointer" }}>{SORTS.map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
      </label>
      {SHOWS.length > 2 ? <div role="group" aria-label="Show challenges" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {SHOWS.map(o => { const on = showOn === o[0]; return <button key={o[0]} type="button" aria-pressed={on} onClick={() => setShow(o[0])} style={{ minHeight: 44, padding: "0 12px", borderRadius: 22, border: "1px solid " + (on ? C.brand : C.border), background: on ? "transparent" : C.surface, color: on ? C.text : C.textSub, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" }}>{o[1] + " · " + counts[o[0]]}</button>; })}
      </div> : null}
    </> : null}
    {open && flat ? <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 12 }}>{flat.map(c => <Row key={c.label} c={c}/>)}</div> : open ? CH_GROUPS.map(g => {
      const rs = shown.filter(c => c.group === g);
      return rs.length ? <div key={g} style={{ marginBottom: 12 }}><div style={sub}>{g}</div><div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{rs.map(c => <Row key={c.label} c={c}/>)}</div></div> : null;
    }) : near.length ? <div style={{ marginBottom: 12 }}><div style={{...(sub),fontFamily:FONT_DISPLAY,fontSize:18,fontWeight:600,letterSpacing:0.7,textTransform:"uppercase",color:C.text,lineHeight:1.2}}>{near[0].cur > 0 ? "Closest to done" : "Start with these"}</div><div style={{ display: "flex", flexDirection: "column", gap: 12 }}>{near.map(c => <Row key={c.label} c={c}/>)}</div></div> : null}
  </div>;
}
