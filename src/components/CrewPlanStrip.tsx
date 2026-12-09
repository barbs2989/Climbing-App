import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { crewStepLine } from "../../lib/inboxOrder.js";

/** One step of crewStage() (ClimbMatchCore): the crew card's 7-step journey. */
export interface CrewStageStep {
  key: string;
  label: string;
  done: boolean;
  summary: string;
  waitingOn: ReadonlyArray<string | number>;
}
/** What crewStage(crew, ctx) returns, as far as the strip reads it. */
export interface CrewStage {
  steps: ReadonlyArray<CrewStageStep>;
  current: string | null;
  index: number;
  agreed: string | null;
}

interface CrewPlanStripProps {
  stage: CrewStage;
  /** The climb or crag the crew is for; tapping it opens that page. */
  placeName: string;
  onOpenPlace: (() => void) | null;
  /** Opens the crew card at sheet `k` (CrewCard's sheet keys), or the card itself when `k` is null. */
  onOpenStep: (k: string | null) => void;
}

/* What the Next step's ONE button does, per crewStage step -- the crew card's own NEXT table (lib/CrewCard.jsx),
   reduced to the sheet it opens. Log has no sheet: it opens the card, where Log the climb lives. */
const NEXT: Record<string, { label: string; k: string | null }> = {
  crew: { label: "See who’s in", k: "crew" },
  day: { label: "Pick a day", k: "day" },
  meet: { label: "Set the meet-up", k: "meet" },
  ready: { label: "Open the checklist", k: "ready" },
  climb: { label: "See the meet-up", k: "meet" },
  log: { label: "Log the climb", k: null },
  vouch: { label: "Vouch for your crew", k: "crew" },
};

function fmtDay(d: string): string {
  try { return new Date(d + "T12:00:00").toLocaleDateString(DLOCALE, { weekday: "short", month: "short", day: "numeric" }); } catch (_e) { return d; }
}

/* THE CREW CHAT'S PLAN STRIP (owner 2026-12-02, grill session: Messages is for getting a climb organised). Pinned
   under the chat's header while the messages scroll: the climb (opens it), the day and the meet-up, then the crew's
   Next step with its one button, which opens that step's sheet on the crew card; closing the sheet comes back here.
   Once all 7 steps are done it is the day line alone. It replaced the climb card at the top of the messages. */
export default function CrewPlanStrip({ stage, placeName, onOpenPlace, onOpenStep }: CrewPlanStripProps) {
  const meet = stage.steps.find(s => s.key === "meet");
  const when = stage.agreed ? fmtDay(stage.agreed) + (meet && meet.done ? " · " + meet.summary : "") : "No day yet";
  const cur = stage.current ? stage.steps[stage.index] : null;
  const next = cur ? NEXT[cur.key] : null;
  const line = crewStepLine(stage);
  return <section aria-label="The plan" style={{ flexShrink: 0, background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "10px 12px", marginBottom: 12 }}>
    <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
      {onOpenPlace
        ? <button type="button" onClick={onOpenPlace} style={{ minHeight: 44, padding: 0, border: "none", background: "transparent", color: C.blue, fontSize: 14, fontWeight: 800, cursor: "pointer", textAlign: "left", overflowWrap: "anywhere" }}>{placeName + " ›"}</button>
        : <span style={{ fontSize: 14, fontWeight: 800, color: C.text, overflowWrap: "anywhere" }}>{placeName}</span>}
      <span style={{ fontSize: 13, fontWeight: 700, color: stage.agreed ? C.text : C.textMuted }}>{when}</span>
    </div>
    {cur && next && line ? <div style={{ display: "flex", alignItems: "center", gap: 10, borderTop: "1px solid " + C.border, marginTop: 8, paddingTop: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: line.mine ? C.amber : C.textSub }}>{line.text}</div>
        {line.mine ? null : <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.4, overflowWrap: "anywhere" }}>{cur.summary}</div>}
      </div>
      <button type="button" onClick={() => onOpenStep(next.k)} style={{ flexShrink: 0, minHeight: 44, padding: "0 14px", borderRadius: 8, border: "none", background: line.mine ? C.actionSolid : C.blueBg, color: C.onSolid, fontSize: 13, fontWeight: 800, cursor: "pointer" }}>{next.label + " ›"}</button>
    </div> : null}
  </section>;
}
