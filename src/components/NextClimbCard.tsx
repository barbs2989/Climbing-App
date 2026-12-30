import type { CSSProperties, ReactNode } from "react";
import { dayText, C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { BTN, BTN_LINK, SOLID_FILL } from "../../lib/buttonStyles.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { TYPE } from "../../lib/scale.js";
import ActionIcon from "./ActionIcon.tsx";
import Chevron from "./Chevron.tsx";

/** What Home knows about the climber's next plan (lib/nextClimb.js). */
export type NextClimb =
  | { state: "loading" }
  /** A read failed: your crews, or (`what`) with no crew to show, your objectives, their target days or their climbs. */
  | { state: "unavailable"; what?: "objectives" }
  /** `asked`: crews you asked to join that the organizer has not answered (Mine lists them). */
  | { state: "none"; asked?: number }
  /** No crew, but an objective with a target day still ahead: the soonest one. Only the climber sees a target day. */
  | { state: "target"; routeId: string | number; name: string; when: string; asked?: number }
  | {
    state: "some";
    crewId: string | number;
    /** The climb or area the crew is for, or "Your crew" when its place could not be resolved. */
    name: string;
    /** The agreed day or the one the organizer locked, else the soonest proposed day still ahead (YYYY-MM-DD), else null. */
    when: string | null;
    /** True when `when` is the day everyone agreed or the organizer locked (Locked in). */
    set: boolean;
    /** How many other active crews there are. */
    more: number;
  };

interface NextClimbCardProps {
  next: NextClimb | null;
  onOpenCrew: (id: string | number) => void;
  /** Crews › Mine: every crew. */
  onSeeCrews: () => void;
  /** Crews › Find. */
  onFind: () => void;
  /** Crews › Mine with + Create a crew open. */
  onStart: () => void;
  /** Start a crew for that climb with the target day filled in. */
  onStartForDay: (routeId: string | number, day: string) => void;
  /** Partner search set to that climb. */
  onFindFor: (routeId: string | number) => void;
}

/* NOT A BOX (owner 2026-12-25: "I still don't like your next climb. Can we not have it be a box?"). It was a grey card
   (2026-12-02), then an orange-washed card with a calendar tile, a chip and two buttons inside it (2026-12-16): a box
   full of boxes on a screen whose other sections are a heading over open rows. Now it is drawn like them, straight on
   the page: Home's section heading, the climb's name in the display face, and the day as large figures with no tile
   round them. The state is coloured words, not a chip. With a crew the whole row opens it (a chevron, no button); the
   one solid button is left for the states that ask you to start something, and every other action is plain text.
   Where it sits is TodayTab's: a plan leads Home, "no plan" comes after Find and Jump back in. */
const HEAD_ROW: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 };
const HEADING: CSSProperties = { margin: 0, fontFamily: FONT_DISPLAY, fontSize: TYPE.lg, fontWeight: 600, lineHeight: 1.15, letterSpacing: 0.7, textTransform: "uppercase", color: C.text };
const NAME: CSSProperties = { display: "block", fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700, color: C.text, lineHeight: 1.1, overflowWrap: "anywhere" };
const SUB: CSSProperties = { fontSize: TYPE.md, color: C.textSub, lineHeight: 1.45 };
const PLAN: CSSProperties = { display: "flex", alignItems: "center", gap: 16, width: "100%", minHeight: 56, boxSizing: "border-box", padding: "4px 2px", textAlign: "left" };
const ROW: CSSProperties = { display: "flex", alignItems: "center", gap: "4px 20px", marginTop: 12, flexWrap: "wrap" };
const GO: CSSProperties = { ...BTN, ...SOLID_FILL(C), border: "none", color: C.onSolid, minHeight: 44, padding: "0 16px", fontFamily: "inherit" };
const TEXT: CSSProperties = { ...BTN_LINK(C), fontSize: TYPE.md, minHeight: 44, fontFamily: "inherit" };

/** Decoration only: every icon here sits beside words that already say it, so a screen reader skips it. */
function Icon({ name, size, color }: { name: string; size: number; color: string }) {
  return <span aria-hidden="true" style={{ display: "inline-flex", flexShrink: 0 }}><ActionIcon name={name} size={size} color={color} /></span>;
}

function Section({ state, right, children }: { state: string; right?: ReactNode; children: ReactNode }) {
  return <section aria-label="Your next climb" data-cm-next-climb={state}>
    <div style={HEAD_ROW}><h2 style={HEADING}>Your next climb</h2>{right}</div>
    {children}
  </section>;
}

/** The day as figures, month over number, in the state's colour. Real text: the line beside it gives only the weekday. */
function Day({ day, tone }: { day: string; tone: string }) {
  const d = new Date(day + "T12:00:00");
  return <span style={{ display: "block", flexShrink: 0, minWidth: 44, textAlign: "center", fontFamily: FONT_DISPLAY, color: tone }}>
    <span style={{ display: "block", fontSize: 20, fontWeight: 600, lineHeight: 1, letterSpacing: 0.7, textTransform: "uppercase" }}>{d.toLocaleDateString(DLOCALE, { month: "short" })}</span>{" "}
    <span style={{ display: "block", fontSize: 40, fontWeight: 700, lineHeight: 0.95 }}>{d.toLocaleDateString(DLOCALE, { day: "numeric" })}</span>{" "}
  </span>;
}

const weekday = (when: string) => dayText(when, "dowLong");

/** The day, the climb's name, and one line under it: the state in its colour, then the rest. */
function Plan({ day, tone, name, icon, state, rest }: { day: string | null; tone: string; name: string; icon: string; state: string | null; rest: string }) {
  return <>
    {day ? <Day day={day} tone={tone} /> : null}
    <span style={{ flex: 1, minWidth: 0 }}>
      <span style={NAME}>{name}</span>{" "}
      <span style={{ ...SUB, display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0 8px", marginTop: 4 }}>
        {state ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: tone, fontWeight: 700 }}><Icon name={icon} size={13} color={tone} />{state}</span> : null}{" "}
        <span>{rest}</span>
      </span>
    </span>
  </>;
}

/**
 * YOUR NEXT CLIMB (owner 2026-12-02, PR 4 of the Crews redesign: the crew, a plan, is the unit). With a crew: its place
 * and its day (Locked in, or the soonest day proposed), and the row opens it. With none: Start a crew, or find one. A
 * failed read of your crews, or with no crew of your objectives and their days, says so; it is not "no plan".
 */
export default function NextClimbCard({ next, onOpenCrew, onSeeCrews, onFind, onStart, onStartForDay, onFindFor }: NextClimbCardProps) {
  if (!next || next.state === "loading") return null;
  if (next.state === "unavailable") return <Section state="unavailable"><div style={{ ...SUB, color: C.amber }}>{next.what === "objectives" ? "Couldn’t load your objectives and target days." : "Couldn’t load your crews."} Check your connection and try again.</div></Section>;
  if (next.state === "none") return <Section state="none">
    <div style={SUB}>{next.asked ? "You’ve asked to join " + (next.asked === 1 ? "a crew" : next.asked + " crews") + " and the organizer hasn’t answered yet. Meanwhile, start your own or find another." : "No climb planned yet. Start a crew and invite climbers into it, or join one."}</div>
    <div style={ROW}>
      <button type="button" onClick={onStart} style={GO}>Start a crew</button>
      <button type="button" onClick={onFind} style={TEXT}>Find a crew or partner</button>
      {next.asked ? <button type="button" onClick={onSeeCrews} style={TEXT}>Your crews</button> : null}
    </div>
  </Section>;
  /* A FALLBACK, NOT A RIVAL (owner, 2026-12-09): a crew always wins this section. With no crew, an objective you gave a
     target day is the plan you have, so it is named here with the two ways to turn it into a trip. */
  if (next.state === "target") {
    const t = next;
    return <Section state="target">
      <div style={PLAN}><Plan day={t.when} tone={C.brand} name={t.name} icon="flag" state="Target day" rest={weekday(t.when) + ", no crew yet"} /></div>
      <div style={{ ...SUB, display: "flex", alignItems: "center", gap: 4, marginTop: 8 }}><Icon name="lock" size={12} color={C.textSub} />Only you see this day.</div>
      <div style={ROW}>
        <button type="button" onClick={function () { onStartForDay(t.routeId, t.when); }} style={GO}>Start a crew for that day</button>
        <button type="button" onClick={function () { onFindFor(t.routeId); }} style={TEXT}>Find partners</button>
        {t.asked ? <button type="button" onClick={onSeeCrews} style={TEXT}>Your crews</button> : null}
      </div>
    </Section>;
  }
  const n = next, locked = n.set && !!n.when;
  const state = locked ? "Locked in" : n.when ? "Proposed" : null;
  const rest = !n.when ? "No day picked yet" : locked ? weekday(n.when) : weekday(n.when) + ", no day agreed yet";
  return <Section state="some" right={n.more > 0 ? <button type="button" onClick={onSeeCrews} style={{ ...TEXT, margin: "-12px 0" }}>{"All " + (n.more + 1) + " crews"}</button> : null}>
    {/* data-cm-fill: a row, not an action button, so the website's stylesheet leaves it the full width of the column. */}
    <button type="button" data-cm-fill aria-label={[n.name, state, n.when && dayText(n.when, "day"), rest].filter(Boolean).join(", ")} onClick={() => onOpenCrew(n.crewId)} style={{ ...PLAN, border: "none", background: "none", color: C.text, fontFamily: "inherit", cursor: "pointer" }}>
      <Plan day={n.when} tone={locked ? C.green : C.amber} name={n.name} icon={locked ? "check" : "clock"} state={state} rest={rest} />
      <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={18} color={C.textMuted} /></span>
    </button>
  </Section>;
}
