import { FONT_MONO } from "../../lib/fonts.js";

/** One of the board's first three rows, as the table under the ridge prints it. */
export interface RankRidgePeak {
  /** The rank the table prints for this row; rows that tie share one, and so share a summit height. */
  rank: number;
  name: string;
  /** The row's number and its unit, e.g. "33 peaks". */
  value: string;
  isMe: boolean;
}

export interface RankRidgeProps {
  /** The palette. Passed in, as LoadingRows takes it, so this file reads nothing from core at module scope. */
  C: { surface: string; borderHi: string; brand: string; text: string; textSub: string; textMuted: string; card: string; amber: string; orange: string };
  /** The first one, two or three ranked rows, in rank order. Empty draws nothing. */
  peaks: RankRidgePeak[];
  /** The viewer's place when they are ranked below the rows in `peaks`; null when they stand on a summit, are unranked or are hidden. */
  myRank: number | null;
  /** How many climbers the board ranks: sets how far up the slope the viewer's knot sits. */
  boardN: number;
  /** Changes when the scope, type or board does, so the viewer's knot is drawn again in its new place. */
  redrawKey: string;
}

const RIDGE_W = 320, RIDGE_H = 132, RIDGE_BASE = 122;
/* Height by RANK, not by position, so two climbers tied for second stand level. */
const ridgeY = (rank: number): number => (rank <= 1 ? 40 : rank === 2 ? 58 : 72);

/**
 * THE RANKS RIDGE (owner, 2026-12-16): the board's first three climbers stand on the summits of one drawn
 * ridge, the same twin-peak line as the app's mark, and the viewer's own place is the rope's knot on the
 * slope below them. It restates the table under it and adds no number of its own, so it is hidden from a
 * screen reader: the rows carry the names. Nothing here moves by itself; the knot fades in once when the
 * board changes, and index.html's reduced-motion rule turns that off.
 */
export default function RankRidge({ C, peaks, myRank, boardN, redrawKey }: RankRidgeProps) {
  const n = Math.min(3, peaks.length);
  if (!n) return null;
  /* Left to right: second, first, third, as a podium stands; one or two climbers sit centred. */
  const order = n === 3 ? [1, 0, 2] : n === 2 ? [1, 0] : [0];
  const xs = n === 3 ? [72, 160, 248] : n === 2 ? [112, 208] : [160];
  const pts = order.map((pi, i) => ({ p: peaks[pi], x: xs[i], y: ridgeY(peaks[pi].rank) }));
  let d = "M0," + RIDGE_BASE;
  pts.forEach((s, i) => {
    if (i) { const prev = pts[i - 1]; d += " L" + (prev.x + s.x) / 2 + "," + (Math.max(prev.y, s.y) + 24); }
    d += " L" + s.x + "," + s.y;
  });
  d += " L" + RIDGE_W + "," + RIDGE_BASE;
  const medal = (rank: number): string => (rank === 1 ? C.amber : rank === 2 ? C.textSub : rank === 3 ? C.orange : C.textMuted);
  /* The viewer below the summits: a knot on the first slope, higher the nearer the top they are, and never on the summit itself. */
  const first = pts[0];
  const f = myRank != null ? 0.12 + 0.66 * (1 - Math.min(1, Math.max(0, (myRank - 1) / Math.max(1, boardN - 1)))) : 0;
  const kx = first.x * f, ky = RIDGE_BASE + (first.y - RIDGE_BASE) * f;
  return (
    <div aria-hidden="true" data-cm-rank-ridge="" style={{ position: "relative", width: "100%", maxWidth: 420, margin: "0 auto 12px", aspectRatio: RIDGE_W + " / " + RIDGE_H }}>
      <svg viewBox={"0 0 " + RIDGE_W + " " + RIDGE_H} width="100%" height="100%" style={{ display: "block", position: "absolute", inset: 0 }}>
        <path d={d + " Z"} fill={C.surface} stroke="none" />
        <path d={d} fill="none" stroke={C.borderHi} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((s, i) => (
          <g key={i}>
            <circle cx={s.x} cy={s.y} r="5" fill={C.card} stroke={s.p.isMe ? C.brand : medal(s.p.rank)} strokeWidth="2" />
            {s.p.isMe ? <circle cx={s.x} cy={s.y} r="1.8" fill={C.brand} /> : null}
          </g>
        ))}
        {myRank != null ? (
          <g key={redrawKey} style={{ animation: "cm-fadein .45s ease-out" }}>
            <path d={"M0," + RIDGE_BASE + " L" + kx + "," + ky} fill="none" stroke={C.brand} strokeWidth="2" strokeLinecap="round" />
            <circle cx={kx} cy={ky} r="5" fill={C.card} stroke={C.brand} strokeWidth="2" />
            <text x={kx + 9} y={Math.min(ky + 15, RIDGE_BASE - 4)} fontSize="10.5" fontWeight="600" fill={C.text} style={{ fontFamily: FONT_MONO }}>{"You, #" + myRank.toLocaleString()}</text>
          </g>
        ) : null}
      </svg>
      {pts.map((s, i) => (
        /* THE LABELS WRAP, THEY ARE NOT CUT (mobile audit, 2026-12-23). Each was one line ending in an ellipsis, so on a
           phone every summit read "9 days out · 1…" and a long name lost its end. A label is as wide as the gap
           between two summits (88 of 320), so two never share a column, and it grows upward from its summit. */
        <div key={i} style={{ position: "absolute", left: (s.x / RIDGE_W) * 100 + "%", bottom: ((RIDGE_H - s.y) / RIDGE_H) * 100 + "%", transform: "translate(-50%,-9px)", width: "27.5%", textAlign: "center", lineHeight: 1.2 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: s.p.isMe ? C.brand : C.text, overflowWrap: "anywhere" }}>{s.p.isMe ? "You" : s.p.name}</div>
          <div style={{ fontSize: 10.5, color: C.textSub, fontFamily: FONT_MONO, overflowWrap: "anywhere" }}>{s.p.value}</div>
        </div>
      ))}
    </div>
  );
}
