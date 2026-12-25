/** One line of the match breakdown, as `compatWhy()` returns it; only what the drawing reads. */
export interface MatchBraidRow {
  k: string;
  /** The most this term can add to the score: the wider its stretch of the braid. */
  max: number;
  /** good: lines up. part: partly. bad: does not. unk: one side left it blank, which is not a mismatch. */
  tone?: string;
}

export interface MatchBraidProps {
  /** The two strand colours, passed in so this file reads nothing from core at module scope. */
  you: string;
  them: string;
  rows: MatchBraidRow[];
  width: number;
  height: number;
  /** Stretch across the box it is in instead of stopping at `width` (the partner card). The line keeps its thickness. */
  fill?: boolean;
}

/**
 * THE MATCH BRAID (owner, 2026-12-16): the match drawn as two strands, you and them. Each term of the
 * score gets a stretch of the braid as wide as its weight: where you line up the strands cross, where you
 * partly do they lean together, and where you do not they run apart. A term one side left blank runs apart
 * too but DOTTED and faint, so a blank never reads as a mismatch. It restates the "How you match" lines and
 * the %, adds nothing of its own, and is hidden from a screen reader. Nothing here moves.
 */
export default function MatchBraid({ you, them, rows, width, height, fill }: MatchBraidProps) {
  const total = rows.reduce((s, r) => s + (r.max > 0 ? r.max : 0), 0);
  if (!total || width <= 0) return null;
  const top = 2.5, bot = height - 2.5, mid = height / 2;
  const segs: { key: string; a: string; b: string; unk: boolean }[] = [];
  let x = 1, youTop = true;
  const usable = width - 2;
  rows.forEach((r) => {
    if (!(r.max > 0)) return;
    const w = (usable * r.max) / total, x1 = x + w, xm = x + w / 2;
    const ya = youTop ? top : bot, yb = youTop ? bot : top;
    let a: string, b: string;
    if (r.tone === "good") {
      a = "M" + x + "," + ya + " C" + xm + "," + ya + " " + xm + "," + yb + " " + x1 + "," + yb;
      b = "M" + x + "," + yb + " C" + xm + "," + yb + " " + xm + "," + ya + " " + x1 + "," + ya;
      youTop = !youTop;
    } else if (r.tone === "part") {
      const pull = (y: number) => mid + (y - mid) * 0.15;
      a = "M" + x + "," + ya + " Q" + xm + "," + pull(ya) + " " + x1 + "," + ya;
      b = "M" + x + "," + yb + " Q" + xm + "," + pull(yb) + " " + x1 + "," + yb;
    } else {
      a = "M" + x + "," + ya + " L" + x1 + "," + ya;
      b = "M" + x + "," + yb + " L" + x1 + "," + yb;
    }
    segs.push({ key: r.k, a, b, unk: r.tone !== "good" && r.tone !== "part" && r.tone !== "bad" });
    x = x1;
  });
  return (
    <svg aria-hidden="true" data-cm-match-braid="" width={fill ? "100%" : width} height={height} viewBox={"0 0 " + width + " " + height} preserveAspectRatio={fill ? "none" : undefined} style={{ display: "block", maxWidth: "100%" }}>
      {segs.map((s) => (
        <g key={s.key} fill="none" strokeWidth={fill ? 2.4 : 1.8} strokeLinecap="round" opacity={s.unk ? 0.45 : 1} strokeDasharray={s.unk ? "1 3.5" : undefined}>
          <path d={s.b} stroke={them} vectorEffect={fill ? "non-scaling-stroke" : undefined} />
          <path d={s.a} stroke={you} vectorEffect={fill ? "non-scaling-stroke" : undefined} />
        </g>
      ))}
    </svg>
  );
}
