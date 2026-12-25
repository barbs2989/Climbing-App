import type { C as Palette } from "../../ClimbMatchCore.jsx";

/** The three answers, in the order they are stored in `climb_logs.grade_feel`. */
const FEEL_RUNGS: [string, string][] = [["soft", "Soft"], ["right", "About right"], ["stiff", "Stiff"]];

export interface GradeFeelLadderProps {
  /** The grade the route page shows, as printed (e.g. "5.9"). */
  grade: string;
  /** The stored answer: "soft", "right", "stiff", or null when not answered. */
  value: string | null;
  /** Called with the new answer; null when the picked rung is tapped again. */
  onChange: (v: string | null) => void;
  /** The app palette. */
  C: typeof Palette;
}

/**
 * HOW DID 5.9 FEEL? drawn as a short ladder lying on its side: two rails, three rungs, and a knot
 * on the rung the climber picked. Each rung is a button that says whether it is pressed; tapping
 * the picked rung clears the answer. The knot only appears in answer to a tap, and index.html's
 * reduced-motion rule turns its pop off. It is kept visually apart from the grade VOTE (0661)
 * below it in the same form, which is a list of real grades.
 */
export default function GradeFeelLadder({ grade, value, onChange, C }: GradeFeelLadderProps) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 12.5, color: C.text, fontWeight: 800, letterSpacing: 0.6 }}>{"HOW DID " + grade.toUpperCase() + " FEEL?"}</div>
        <div style={{ fontSize: 12.5, color: C.textMuted, flexShrink: 0 }}>{value ? "Tap again to clear" : "Tap a rung"}</div>
      </div>
      <div style={{ position: "relative", height: 92 }}>
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 8, height: 2, background: C.field }} />
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 54, height: 2, background: C.field }} />
        <div role="group" aria-label={"How the grade " + grade + " felt"} style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {FEEL_RUNGS.map(function (o) {
            const on = value === o[0];
            return (
              <button key={o[0]} type="button" aria-pressed={on} onClick={function () { onChange(on ? null : o[0]); }} style={{ position: "relative", background: "transparent", border: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer", fontFamily: "inherit", color: on ? C.text : C.textSub }}>
                <span aria-hidden="true" style={{ marginTop: 8, width: on ? 4 : 2, height: 48, background: on ? C.brand : C.field, borderRadius: 2 }} />
                {on ? <span aria-hidden="true" style={{ position: "absolute", top: 22, left: "50%", width: 20, height: 20, marginLeft: -10, boxSizing: "border-box", borderRadius: "50%", background: C.card, border: "4px solid " + C.brand, animation: "cm-pop .28s ease-out" }} /> : null}
                <span style={{ marginTop: 10, fontSize: 14, fontWeight: on ? 700 : 500, whiteSpace: "nowrap" }}>{o[1]}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, marginTop: 6 }}>Counted with other climbers’ answers on the climb’s page. It never changes the grade.</div>
    </div>
  );
}
