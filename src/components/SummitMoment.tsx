import { useEffect, useState } from "react";
import { C, uElev } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { RADIUS, TYPE } from "../../lib/scale.js";
import { BTN_MAIN, BTN_QUIET } from "../../lib/buttonStyles.js";

export interface SummitMomentProps {
  /** The name in the heading: the peak, or the climb's own name where it is not filed under a peak. */
  peak: string;
  /** The line under it: the climb and its grade ("West Ridge, 5.7"); "" leaves it out. */
  line: string;
  /** The climb's high point in feet, or null when the catalog has none (then no height is drawn). */
  elevFt: number | null;
  /** The day climbed, already in the climber's own date format. */
  dayText: string;
  /** Which of the climber's summits this is, this one counted; 0 when their logbook could not be read. */
  entry: number;
  /** Their summit before this one, for the register's earlier line; null when there is none. */
  earlier: { name: string; dayText: string } | null;
  /** Where the save stands, in the log form's own words ("Saving to your logbook…"). */
  status: string;
  /** The save did not go through: the status is drawn as a warning. */
  statusBad: boolean;
  /** Done: on to the form's second step (How was it?). */
  onDone: () => void;
}

const RIDGE = "M0 116 L40 96 L70 104 L112 70 L138 80 L176 46 L196 58 L236 10 L258 40 L290 34 L318 76 L342 70";
const still = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The picture a climber can share: the same words and ridge on a 1080 x 1350 card. Null when the device cannot draw it. */
function drawCard(p: Pick<SummitMomentProps, "peak" | "line" | "elevFt" | "dayText">): Promise<Blob | null> {
  return new Promise(resolve => {
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"); if (!g || !cv.toBlob) { resolve(null); return; }
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    g.textBaseline = "top";
    g.fillStyle = C.brand; g.font = "500 30px " + FONT_MONO; g.fillText("S U M M I T", 80, 110);
    g.fillStyle = C.text; g.font = "600 120px " + FONT_DISPLAY;
    /* a long peak name is wrapped onto two lines, then squeezed */
    const words = p.peak.toUpperCase().split(" "); let a = "", b = "";
    words.forEach(w => { const t = a ? a + " " + w : w; if (!b && g.measureText(t).width <= W - 160) a = t; else b = b ? b + " " + w : w; });
    g.fillText(a, 80, 170, W - 160); let y = 300;
    if (b) { g.fillText(b, 80, 290, W - 160); y = 420; }
    if (p.line) { g.fillStyle = C.textSub; g.font = "400 40px system-ui, sans-serif"; g.fillText(p.line, 80, y, W - 160); }
    y += 110;
    const s = (W - 160) / 342;
    g.strokeStyle = C.brand; g.lineWidth = 6; g.lineJoin = "miter"; g.beginPath();
    RIDGE.split(" L").forEach((seg, i) => { const [px, py] = seg.replace("M", "").split(" ").map(Number); if (i) g.lineTo(80 + px * s, y + py * s); else g.moveTo(80 + px * s, y + py * s); });
    g.stroke();
    g.fillStyle = C.bg; g.beginPath(); g.arc(80 + 236 * s, y + 10 * s, 14, 0, Math.PI * 2); g.fill(); g.stroke();
    y += 120 * s + 70;
    if (p.elevFt != null) { g.fillStyle = C.text; g.font = "500 150px " + FONT_MONO; g.fillText(uElev(p.elevFt), 80, y, W - 160); y += 190; }
    g.fillStyle = C.textSub; g.font = "400 40px " + FONT_MONO; g.fillText(p.dayText, 80, y);
    g.fillStyle = C.brand; g.font = "600 50px " + FONT_DISPLAY; g.fillText("ClimbMatch", 80, H - 130);
    cv.toBlob(bl => resolve(bl), "image/png");
  });
}

/**
 * The summit moment (owner 2026-12-25, the "alive and interactive" mock-ups): what the log form shows in place of
 * its second step when the climb just logged reached a summit. The peak's name, the ridge drawn up to it, its height
 * counted up, and the climber's own summit register with this entry written in. It follows the tap on Log it and
 * plays once; under reduced motion everything is simply there. A turn-around never comes here. The save is still in
 * flight when it opens, so it carries the form's own line on where the save stands and never says more than that.
 * Done goes on to How was it?. Reads core (`C`, `uElev`) at render time only.
 */
export default function SummitMoment({ peak, line, elevFt, dayText, entry, earlier, status, statusBad, onDone }: SummitMomentProps) {
  /* The height in the climber's own unit: "9,415 ft" or "2,870 m". Counted up from zero over the ridge's own 1.4 s. */
  const full = elevFt != null ? uElev(elevFt) : "";
  const top = Number(full.split(" ")[0].replace(/[^0-9]/g, "")) || 0, unit = full.split(" ")[1] || "";
  const [shown, setShown] = useState(() => (still() ? top : 0));
  useEffect(() => {
    if (still() || !top) { setShown(top); return; }
    const t0 = Date.now();
    const t = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / 1400); setShown(Math.round(top * (1 - Math.pow(1 - p, 3)))); if (p >= 1) clearInterval(t); }, 40);
    return () => clearInterval(t);
  }, [top]);
  const [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const share = () => {
    if (busy) return; setBusy(true); setNote("");
    const cant = () => { setBusy(false); setNote("Couldn’t draw the picture on this device."); };
    drawCard({ peak, line, elevFt, dayText }).then(b => {
      setBusy(false);
      if (!b) { cant(); return; }
      const name = "climbmatch-summit.png", txt = "Summit: " + peak + (line ? " (" + line + ")" : "") + ". ClimbMatch";
      const file = typeof File !== "undefined" ? new File([b], name, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], text: txt }).catch(() => { /* the climber closed the sheet */ }); return; }
      const url = URL.createObjectURL(b), a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNote("Picture saved to your downloads.");
    }, cant);
  };
  const mono = { fontFamily: FONT_MONO, color: C.textSub } as const;
  return (
    <section aria-label={"Summit: " + peak} style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: 12, padding: "24px 24px 16px" }}>
      <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.xs, letterSpacing: 2, color: C.brand, textTransform: "uppercase" }}>Summit</div>
      <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 44, lineHeight: 0.95, letterSpacing: 0.7, textTransform: "uppercase", color: C.text, overflowWrap: "anywhere" }}>{peak}</h2>
      {line ? <div style={{ fontSize: TYPE.sm, color: C.textSub }}>{line}</div> : null}
      <svg viewBox="0 0 342 120" role="img" aria-label="The ridge, drawn up to the summit" style={{ width: "100%", maxWidth: 420, height: "auto", flexShrink: 0 }}>
        <path d={RIDGE} fill="none" stroke={C.brand} strokeWidth="2" strokeLinejoin="miter" strokeDasharray="700" style={{ animation: "cm-draw 1.4s ease-out" }} />
        <circle cx="236" cy="10" r="4.5" fill={C.bg} stroke={C.brand} strokeWidth="2" />
      </svg>
      {top ? <div style={{ display: "flex", alignItems: "baseline", gap: 8 }} aria-label={full}>
        <span aria-hidden="true" style={{ fontFamily: FONT_MONO, fontWeight: 500, fontSize: 56, lineHeight: 1, color: C.text }}>{shown.toLocaleString()}</span>
        <span aria-hidden="true" style={{ ...mono, fontSize: TYPE.lg }}>{unit}</span>
      </div> : null}
      <div style={{ border: "1px solid " + C.border, borderRadius: RADIUS.lg, background: C.card, padding: "12px 16px", marginTop: 4 }}>
        <div style={{ ...mono, display: "flex", justifyContent: "space-between", gap: 12, fontSize: TYPE.micro, letterSpacing: 1.5, textTransform: "uppercase" }}><span>Your summit register</span>{entry > 0 ? <span>{"Entry " + entry}</span> : null}</div>
        {earlier ? <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "8px 0", borderBottom: "1px solid " + C.borderLight, fontSize: TYPE.sm, color: C.textSub }}><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{earlier.name}</span><span style={{ ...mono, flexShrink: 0 }}>{earlier.dayText}</span></div> : null}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "8px 0 4px" }}>
          <span style={{ minWidth: 0, fontFamily: FONT_DISPLAY, fontStyle: "italic", fontWeight: 600, fontSize: 24, lineHeight: 1.2, color: C.brand, overflowWrap: "anywhere", animation: "cm-write 1s ease-out .9s backwards" }}>{peak}</span>
          <span style={{ ...mono, color: C.text, fontSize: TYPE.sm, flexShrink: 0 }}>{dayText}</span>
        </div>
      </div>
      <div role="status" style={{ fontSize: TYPE.sm, lineHeight: 1.45, color: statusBad ? C.amber : C.textSub }}>{status}</div>
      <div style={{ flex: 1 }} />
      {note ? <div role="status" style={{ fontSize: TYPE.sm, color: C.textSub }}>{note}</div> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={share} disabled={busy} style={{ ...BTN_QUIET(C), flex: 1, minHeight: 48, fontSize: TYPE.base }}>{busy ? "Drawing…" : "Share the picture"}</button>
        <button onClick={onDone} style={{ ...BTN_MAIN(C), flex: 1, minHeight: 48, fontSize: TYPE.lg }}>Done</button>
      </div>
    </section>
  );
}
