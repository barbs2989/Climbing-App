import { NOT_A_COMPLETION } from "../../lib/ticks.js";
import { useState } from "react";
import { C, ROUTES, routeGradeSystem } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import type { PyramidLog, PyramidRoute, StoredPyramid } from "./AscentPyramid.tsx";

export interface SendsCairnProps {
  /** The other climber's logs when App hydrated them; when present they win over `pyramid`. */
  logs?: ReadonlyArray<PyramidLog> | null;
  pyramid?: StoredPyramid | null;
  routeById?: (id: string | number) => PyramidRoute | null | undefined;
}
/** One stone: a grade band, how many sends sit in it, and where it sorts (hardest first). */
interface Stone { band: string; n: number; ord: number }
interface SysStack { stones: Record<string, Stone>; tries: number; top: string | null; topOrd: number }

const SYS_ORDER = ["yds", "v", "class", "wi", "m", "aid"];
const SYS_LABEL: Record<string, string> = { yds: "Roped climbing", v: "Bouldering", class: "Peaks & scrambles", wi: "Ice", m: "Mixed", aid: "Aid" };
/* Four hand-cut corner sets, taken in turn, so no two neighbouring stones are the same shape. */
const STONE_RADII = ["16px 20px 14px 18px", "18px 14px 20px 15px", "15px 20px 16px 22px", "20px 16px 22px 16px"];

/** The band a grade falls in: 5.10a to 5.10d are all "5.10"; a V, WI, M or Class grade keeps its number and drops the rest. */
function bandOf(sys: string, grade: string): string {
  if (sys === "yds") { const m = grade.match(/5\.(\d+)/); return m ? "5." + m[1] : grade; }
  if (sys === "v") { const m = grade.match(/v\s*(\d+)/i); return m ? "V" + m[1] : grade; }
  if (sys === "wi") { const m = grade.match(/wi\s*(\d+)/i); return m ? "WI" + m[1] : grade; }
  if (sys === "m") { const m = grade.match(/m\s*(\d+)/i); return m ? "M" + m[1] : grade; }
  if (sys === "class") { const m = grade.match(/(\d+)/); return m ? "Class " + m[1] : grade; }
  if (sys === "aid") { const m = grade.match(/([AC])\s*(\d+)/i); return m ? m[1].toUpperCase() + m[2] : grade; }
  return grade;
}
/** Where a grade sorts inside its system, letter included, so "top" names the hardest exact grade. */
function ordOf(sys: string, grade: string): number {
  if (sys === "yds") { const m = grade.match(/5\.(\d+)([a-d]?)/); return m ? parseInt(m[1], 10) + (m[2] ? ("abcd".indexOf(m[2]) + 1) / 5 : 0.5) : 0; }
  const m = grade.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

/** SENDS BY GRADE on ANOTHER climber's profile: one stone per grade band, hardest on top, each as wide as its share of the sends. Your own profile and every résumé keep `AscentPyramid`'s exact-grade, per-style bars. Nothing here is tappable but the system switch. */
export default function SendsCairn({ logs, pyramid, routeById }: SendsCairnProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const bySys: Record<string, SysStack> = {};
  const put = (sys: string, grade: string, n: number, sent: boolean) => {
    const s = (bySys[sys] = bySys[sys] || { stones: {}, tries: 0, top: null, topOrd: -1 });
    if (!sent) { s.tries += n; return; }
    const band = bandOf(sys, grade), o = ordOf(sys, grade);
    const st = (s.stones[band] = s.stones[band] || { band, n: 0, ord: Math.floor(o) });
    st.n += n;
    if (o > s.topOrd) { s.topOrd = o; s.top = grade; }
  };
  /* Counted as AscentPyramid counts: a not-sent tick is not a send, a snow or glacier grade is left out, and logs win over the stored summary. */
  if (logs && logs.length) logs.forEach(l => {
    const r = routeById ? routeById(l.routeId) : ROUTES.find(x => x.id === l.routeId);
    if (!r || !r.grade || /snow|glacier/i.test(r.grade)) return;
    const sys = routeGradeSystem(r);
    if (!sys) return;
    const t = l.tickType || "";
    put(sys, r.grade, 1, !NOT_A_COMPLETION.includes(t));
  });
  else if (pyramid) {
    const add = (sys: string, obj?: Record<string, number> | null) => { Object.keys(obj || {}).forEach(g => { const n = obj ? obj[g] : 0; if (n) put(sys, g, n, true); }); };
    add("yds", pyramid.rock); add("v", pyramid.boulder);
  }
  const systems = Object.keys(bySys).filter(k => Object.keys(bySys[k].stones).length).sort((a, b) => SYS_ORDER.indexOf(a) - SYS_ORDER.indexOf(b));
  if (!systems.length) return <div style={{ fontSize: 12.5, color: C.textMuted, lineHeight: 1.6, padding: "4px 0" }}>No sends to show yet.</div>;
  const sys = picked && systems.indexOf(picked) >= 0 ? picked : systems[0];
  const stack = bySys[sys];
  const stones = Object.values(stack.stones).sort((a, b) => b.ord - a.ord || (a.band < b.band ? 1 : -1));
  const max = Math.max.apply(null, stones.map(s => s.n).concat([1]));
  /* Every stone is centred, so its two words sit in columns as wide as the longest of each: without them "5.6 · 1 send", one letter shorter than "5.9 · 3 sends", started further right (owner, 2026-12-24). The mono face makes 1ch exactly one character. */
  const sendsText = (n: number) => n + " send" + (n !== 1 ? "s" : "");
  const bandCh = Math.max(...stones.map(s => s.band.length)), sendsCh = Math.max(...stones.map(s => sendsText(s.n).length));
  const total = stones.reduce((t, s) => t + s.n, 0);
  return <div>
    {systems.length > 1 ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{systems.map(k => { const on = k === sys; return <button key={k} type="button" aria-pressed={on} onClick={() => setPicked(k)} style={{ minHeight: 44, padding: "0 14px", borderRadius: 16, background: on ? C.blueBg : "transparent", border: on ? "1.5px solid " + C.blue : "1px solid " + C.border, color: on ? C.text : C.textSub, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{SYS_LABEL[k] || k}</button>; })}</div> : null}
    <div style={{ fontSize: 12.5, color: C.textSub, marginBottom: 8 }}>{(systems.length > 1 ? "" : (SYS_LABEL[sys] || sys) + " · ") + total + " send" + (total !== 1 ? "s" : "") + (stack.top ? " · top " + stack.top : "") + (stack.tries ? " · " + stack.tries + " not sent" : "")}</div>
    <div role="list" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "4px 0" }}>{stones.map((s, i) => <div key={s.band} role="listitem" style={{ width: (44 + 56 * s.n / max) + "%", minWidth: 172, maxWidth: "100%", minHeight: 42, boxSizing: "border-box", borderRadius: STONE_RADII[i % STONE_RADII.length], background: C.card, border: "1px solid " + C.border, color: C.text, display: "flex", alignItems: "center", justifyContent: "center", gap: 12, padding: "4px 14px", whiteSpace: "nowrap" }}><span style={{ fontFamily: FONT_MONO, fontSize: 14.5, fontWeight: 600, minWidth: bandCh + "ch" }}>{s.band}</span><span style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.textSub, minWidth: sendsCh + "ch" }}>{sendsText(s.n)}</span></div>)}</div>
    <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, textAlign: "center", marginTop: 6 }}>Grouped by grade band, hardest on top. A wider stone holds more sends.</div>
  </div>;
}
