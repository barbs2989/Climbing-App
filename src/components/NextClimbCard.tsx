import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { CARD, EYEBROW } from "../../lib/cardStyles.js";
import { BTN_PRIMARY, BTN_SECONDARY } from "../../lib/buttonStyles.js";

/** What Home knows about the climber's next plan (App's homeNextClimb). */
export type NextClimb =
  | { state: "loading" }
  | { state: "unavailable" }
  /** `asked`: crews you asked to join that the organizer has not answered (Mine lists them). */
  | { state: "none"; asked?: number }
  /** No crew, but an objective with a target day still ahead: the soonest one. Only the climber sees a target day. */
  | { state: "target"; routeId: string | number; name: string; when: string; asked?: number }
  | {
    state: "some";
    crewId: string | number;
    /** The climb or area the crew is for, or "Your crew" when its place could not be resolved. */
    name: string;
    /** The agreed day, else the soonest proposed day still ahead (YYYY-MM-DD), else null. */
    when: string | null;
    /** True when `when` is the day everyone agreed (Locked in). */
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

/**
 * YOUR NEXT CLIMB (owner 2026-12-02, PR 4 of the Crews redesign: the crew, a plan, is the unit, so Home leads with the
 * next one). With a crew: its place and its day (Locked in, or the soonest day proposed), and Open crew. With none:
 * Get out climbing -- Find a crew or partner, or Start a crew. A failed crews read says so; it is not "no plan".
 */
export default function NextClimbCard({ next, onOpenCrew, onSeeCrews, onFind, onStart, onStartForDay, onFindFor }: NextClimbCardProps) {
  if (!next || next.state === "loading") return null;
  const box = { ...CARD(C), marginBottom: 14 };
  const title = { fontSize: 16, fontWeight: 800, color: C.text, lineHeight: 1.3, overflowWrap: "anywhere" as const };
  const sub = { fontSize: 12.5, color: C.textSub, lineHeight: 1.5, marginTop: 3 };
  if (next.state === "unavailable") return <section aria-label="Your next climb" data-cm-next-climb="unavailable" style={box}><div style={EYEBROW(C.blue)}>Your next climb</div><div style={{ ...sub, color: C.amber }}>Couldn’t load your crews — check your connection and try again.</div></section>;
  if (next.state === "none") return <section aria-label="Your next climb" data-cm-next-climb="none" style={box}>
    <div style={EYEBROW(C.blue)}>Your next climb</div>
    <div style={title}>Get out climbing</div>
    <div style={sub}>{next.asked ? "You’ve asked to join " + (next.asked === 1 ? "a crew" : next.asked + " crews") + " — waiting on the organizer. Meanwhile, find another crew or a partner, or start your own." : "No climb planned yet. Join a crew or find a partner, or start a plan and invite climbers into it."}</div>
    <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
      <button type="button" onClick={onFind} style={{ ...BTN_PRIMARY(C), flex: "1 1 150px", minHeight: 44 }}>Find a crew or partner</button>
      <button type="button" onClick={onStart} style={{ ...BTN_SECONDARY(C), flex: "1 1 110px", minHeight: 44 }}>Start a crew</button>
      {next.asked ? <button type="button" onClick={onSeeCrews} style={{ ...BTN_SECONDARY(C), flex: "1 1 110px", minHeight: 44 }}>Your crews</button> : null}
    </div>
  </section>;
  /* A FALLBACK, NOT A RIVAL (owner, 2026-12-09): a crew always wins this card. With no crew, an objective you gave a
     target day is the plan you have, so the card names it and offers the two ways to turn it into a trip. */
  if (next.state === "target") {
    const t = next;
    const tDay = new Date(t.when + "T12:00:00").toLocaleDateString(DLOCALE, { weekday: "short", month: "short", day: "numeric" });
    return <section aria-label="Your next climb" data-cm-next-climb="target" style={box}>
      <div style={EYEBROW(C.blue)}>Your next climb</div>
      <div style={title}>{t.name}</div>
      <div style={sub}>{"Your target day is " + tDay + " · no crew yet. Only you see this day."}</div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button type="button" onClick={function () { onStartForDay(t.routeId, t.when); }} style={{ ...BTN_PRIMARY(C), flex: "1 1 150px", minHeight: 44 }}>Start a crew for that day</button>
        <button type="button" onClick={function () { onFindFor(t.routeId); }} style={{ ...BTN_SECONDARY(C), flex: "1 1 110px", minHeight: 44 }}>Find partners</button>
        {t.asked ? <button type="button" onClick={onSeeCrews} style={{ ...BTN_SECONDARY(C), flex: "1 1 110px", minHeight: 44 }}>Your crews</button> : null}
      </div>
    </section>;
  }
  const day = next.when ? new Date(next.when + "T12:00:00").toLocaleDateString(DLOCALE, { weekday: "short", month: "short", day: "numeric" }) : "";
  const line = next.set ? day + " · Locked in" : next.when ? "Proposed " + day + " · no day agreed yet" : "No day picked yet";
  return <section aria-label="Your next climb" data-cm-next-climb="some" style={box}>
    <div style={EYEBROW(C.blue)}>Your next climb</div>
    <div style={title}>{next.name}</div>
    <div style={{ ...sub, color: next.set ? C.green : C.textSub, fontWeight: next.set ? 700 : 400 }}>{line}</div>
    <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
      <button type="button" onClick={() => onOpenCrew(next.crewId)} style={{ ...BTN_PRIMARY(C), flex: "1 1 150px", minHeight: 44 }}>Open crew</button>
      {next.more > 0 ? <button type="button" onClick={onSeeCrews} style={{ ...BTN_SECONDARY(C), flex: "1 1 110px", minHeight: 44 }}>{"All crews · " + (next.more + 1)}</button> : null}
    </div>
  </section>;
}
