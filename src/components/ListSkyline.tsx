import { C } from "../../ClimbMatchCore.jsx";
import { FONT_MONO } from "../../lib/fonts.js";
import { TYPE } from "../../lib/scale.js";

export interface SkylinePeak { id: string; name?: string | null; ft?: number | null; on: boolean }
export interface ListSkylineProps {
  /** The list's peaks, in the list's own order. */
  peaks: ReadonlyArray<SkylinePeak>;
  /** Every peak the list counts is stood on. */
  finished: boolean;
  /** The climber's own list: only then is the finisher badge theirs to be told about. */
  mine: boolean;
}

const W = 358, H = 76, BASE = 72;

/**
 * A peak list as a skyline (owner 2026-12-26, the "alive and interactive" mock-ups: "do rest"). One peak per summit,
 * in the list's order and as tall as its height against the list's lowest and highest. A peak not stood on yet is a
 * dashed outline; one stood on is inked in, and the whole line turns green when the list is finished. The ink is drawn
 * once as the list's page opens (the tap that opened it), a peak after a peak, and not again. The rows underneath say
 * the same thing peak by peak, so the picture is `role="img"` with the count for its name.
 */
export default function ListSkyline({ peaks, finished, mine }: ListSkylineProps) {
  const n = peaks.length;
  const fts = peaks.map(p => Number(p.ft) || 0).filter(f => f > 0);
  const lo = fts.length ? Math.min(...fts) : 0, hi = fts.length ? Math.max(...fts) : 0;
  /* Summits are spread from one half-peak in to one half-peak short of the far edge, so the first and last are drawn whole. */
  const half = Math.min(Math.max((W / n) * 0.85, 7), W / 4), gap = n > 1 ? (W - 2 * half) / (n - 1) : 0;
  const tall = (p: SkylinePeak) => { const f = Number(p.ft) || 0; return 20 + (hi > lo && f > 0 ? (f - lo) / (hi - lo) : 0.5) * 44; };
  const shape = (p: SkylinePeak, i: number) => { const x = n > 1 ? half + gap * i : W / 2; return "M" + (x - half).toFixed(1) + "," + BASE + " L" + x.toFixed(1) + "," + (BASE - tall(p)).toFixed(1) + " L" + (x + half).toFixed(1) + "," + BASE; };
  const done = peaks.filter(p => p.on).length;
  const ink = finished ? C.green : C.brand;
  const step = done ? Math.min(70, 900 / done) : 0;
  let k = 0;
  return (
    <div data-list-skyline={finished ? "finished" : "open"} style={{ padding: "8px 8px 12px" }}>
      <svg viewBox={"0 0 " + W + " " + H} role="img" aria-label={"The list as a skyline: " + done + " of " + n + " stood on"} style={{ display: "block", width: "100%", height: "auto" }}>
        {peaks.map((p, i) => p.on ? null : <path key={p.id} d={shape(p, i)} fill={C.bg} stroke={C.textMuted} strokeWidth="1" strokeDasharray="3 3" strokeLinejoin="round" />)}
        {peaks.map((p, i) => p.on ? <path key={p.id} data-peak-inked="" d={shape(p, i)} pathLength={700} fill={C.bg} stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeDasharray="700" style={{ animation: "cm-draw .5s ease-out " + Math.round(step * k++) + "ms both" }} /> : null)}
        <line x1="0" y1={BASE} x2={W} y2={BASE} stroke={C.textMuted} strokeWidth="1" />
      </svg>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 8 }}>
        <span style={{ flex: 1, minWidth: 0, fontFamily: FONT_MONO, fontSize: TYPE.xs, letterSpacing: 2, textTransform: "uppercase", color: finished ? C.green : C.textSub }}>{finished ? "List finished" : "Stood on"}</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.base, fontWeight: 700, color: finished ? C.green : C.text }}>{done + " / " + n}</span>
      </div>
      {finished && mine ? <div style={{ fontSize: TYPE.sm, color: C.textSub, lineHeight: 1.45, marginTop: 4 }}>The finisher badge is in your trophy case.</div> : null}
    </div>
  );
}
