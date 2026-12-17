import type { CSSProperties, ReactNode } from "react";
import { C, DLOCALE } from "../../ClimbMatchCore.jsx";
import { BTN, BTN_SECONDARY, SOLID_FILL } from "../../lib/buttonStyles.js";
import { HERO_SHEEN } from "../../lib/ScreenHero.jsx";
import ActionIcon from "./ActionIcon.tsx";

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

/* THE BRAND, NOT A GREY BOX (owner 2026-12-16: "your next climb section on homepage needs to fit the brand better with
   ui"). It sits right under Home's greeting, whose header is the topo-lined warm glow (HOME_GLOW), and it was the one
   generic CARD on the screen with a BLUE eyebrow and navy button. Now it carries the same language as that header:
   a faint orange wash, an orange edge and HERO_SHEEN's lift, the eyebrow in
   C.brand, and the brand's solid orange (SOLID_FILL) on its one main action. A dated plan leads with a calendar tile
   (month over day) so the day reads at a glance, and its state is a chip: green Locked in, amber Proposed, orange
   Target day. The tile is decoration (aria-hidden): the full date is still in the text beside the chip.
   TEXT STAYS AA OVER THE LINES (audit 2026-12-16): the topo's orange contour (27% opacity) runs BEHIND the words, and
   where it crossed a glyph the orange eyebrow measured 3.35:1 and the muted lock line 2.94:1. A scrim of the card's own
   colour (60%) sits between the topo and the text, and the wash is 12%: worst case over a line is then 4.70:1 for the
   eyebrow and 6.18:1 for C.textSub, which is why the lock line is textSub and not textMuted. axe cannot measure text on
   a background image (it reports these "incomplete"), so these numbers were worked out from the palette.
   SMALLER, NO TOPO (owner 2026-12-16: "remove the topo image for the your next climb", "make your next climb smaller
   too"): the contour rings belong to the greeting header alone, so the card is the wash on C.card with no lines behind
   the words (and no scrim to hold them back), and it is tighter -- less padding, a smaller title and tile -- while its
   buttons keep the 44px a thumb needs. */
const BRAND_EDGE = "rgba(255,138,61,0.34)";
const BOX: CSSProperties = { boxSizing: "border-box", overflow: "hidden", borderRadius: 16, padding: "11px 12px 11px", marginBottom: 10, border: "1px solid " + BRAND_EDGE, boxShadow: HERO_SHEEN, background: "linear-gradient(150deg, rgba(255,138,61,0.12) 0%, rgba(255,138,61,0.03) 55%, rgba(255,138,61,0) 100%), " + C.card };
const EYEBROW_ROW: CSSProperties = { display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 800, color: C.brand, textTransform: "uppercase", letterSpacing: 0.9, marginBottom: 7 };
const TITLE: CSSProperties = { fontSize: 16, fontWeight: 800, color: C.text, lineHeight: 1.25, overflowWrap: "anywhere" };
const SUB: CSSProperties = { fontSize: 12.5, color: C.textSub, lineHeight: 1.4 };
const ROW: CSSProperties = { display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" };
const GO: CSSProperties = { ...BTN, ...SOLID_FILL(C), border: "1px solid " + C.actionSolid, color: C.onSolid, flex: "1 1 150px", minHeight: 44 };
const ALT: CSSProperties = { ...BTN_SECONDARY(C), flex: "1 1 110px", minHeight: 44 };

/** Decoration only: every icon here sits beside words that already say it, so a screen reader skips it. */
function Icon({ name, size, color }: { name: string; size: number; color: string }) {
  return <span aria-hidden="true" style={{ display: "inline-flex", flexShrink: 0 }}><ActionIcon name={name} size={size} color={color} /></span>;
}

function Eyebrow() {
  return <div style={EYEBROW_ROW}><Icon name="mountain" size={14} color={C.brand} />Your next climb</div>;
}

/** The leading tile: a calendar page for a dated plan, the mountain mark otherwise. */
function Tile({ day, tone }: { day?: string | null; tone: string }) {
  const tile: CSSProperties = { flexShrink: 0, width: 44, height: 48, boxSizing: "border-box", borderRadius: 10, background: C.surface, border: "1px solid " + (day ? tone : BRAND_EDGE), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", overflow: "hidden" };
  if (!day) return <div aria-hidden="true" style={{ ...tile, background: C.orangeBg }}><Icon name="mountain" size={22} color={C.brand} /></div>;
  const d = new Date(day + "T12:00:00");
  return <div aria-hidden="true" style={{ ...tile, justifyContent: "flex-start" }}>
    <div style={{ width: "100%", textAlign: "center", background: tone, color: C.onBright, fontSize: 9.5, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", padding: "2px 0" }}>{d.toLocaleDateString(DLOCALE, { month: "short" })}</div>
    <div style={{ fontSize: 18, fontWeight: 800, color: C.text, lineHeight: 1.1, marginTop: 3 }}>{d.toLocaleDateString(DLOCALE, { day: "numeric" })}</div>
  </div>;
}

/** A one- or two-word state, never a sentence (check:token-boxes). */
function Chip({ icon, color, bg, children }: { icon: string; color: string; bg: string; children: ReactNode }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 9px", borderRadius: 12, background: bg, color, fontSize: 11.5, fontWeight: 800, lineHeight: 1.3, whiteSpace: "nowrap", flexShrink: 0 }}><Icon name={icon} size={12} color={color} />{children}</span>;
}

function Head({ tile, title, children }: { tile: ReactNode; title: string; children: ReactNode }) {
  return <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
    {tile}
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={TITLE}>{title}</div>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px 8px", marginTop: 4 }}>{children}</div>
    </div>
  </div>;
}

const fmtDay = (when: string) => new Date(when + "T12:00:00").toLocaleDateString(DLOCALE, { weekday: "short", month: "short", day: "numeric" });

/**
 * YOUR NEXT CLIMB (owner 2026-12-02, PR 4 of the Crews redesign: the crew, a plan, is the unit, so Home leads with the
 * next one). With a crew: its place and its day (Locked in, or the soonest day proposed), and Open crew. With none:
 * Get out climbing -- Find a crew or partner, or Start a crew. A failed crews read says so; it is not "no plan".
 */
export default function NextClimbCard({ next, onOpenCrew, onSeeCrews, onFind, onStart, onStartForDay, onFindFor }: NextClimbCardProps) {
  if (!next || next.state === "loading") return null;
  if (next.state === "unavailable") return <section aria-label="Your next climb" data-cm-next-climb="unavailable" style={BOX}><Eyebrow /><div style={{ ...SUB, color: C.amber }}>Couldn’t load your crews — check your connection and try again.</div></section>;
  if (next.state === "none") return <section aria-label="Your next climb" data-cm-next-climb="none" style={BOX}>
    <Eyebrow />
    <Head tile={<Tile tone={C.brand} />} title="Get out climbing">
      <div style={SUB}>{next.asked ? "You’ve asked to join " + (next.asked === 1 ? "a crew" : next.asked + " crews") + " — waiting on the organizer. Meanwhile, find another crew or a partner, or start your own." : "No climb planned yet. Join a crew or find a partner, or start a plan and invite climbers into it."}</div>
    </Head>
    <div style={ROW}>
      <button type="button" onClick={onFind} style={GO}>Find a crew or partner</button>
      <button type="button" onClick={onStart} style={ALT}>Start a crew</button>
      {next.asked ? <button type="button" onClick={onSeeCrews} style={ALT}>Your crews</button> : null}
    </div>
  </section>;
  /* A FALLBACK, NOT A RIVAL (owner, 2026-12-09): a crew always wins this card. With no crew, an objective you gave a
     target day is the plan you have, so the card names it and offers the two ways to turn it into a trip. */
  if (next.state === "target") {
    const t = next;
    return <section aria-label="Your next climb" data-cm-next-climb="target" style={BOX}>
      <Eyebrow />
      <Head tile={<Tile day={t.when} tone={C.brand} />} title={t.name}>
        <Chip icon="flag" color={C.brand} bg={C.orangeBg}>Target day</Chip>
        <span style={SUB}>{fmtDay(t.when) + " · no crew yet"}</span>
      </Head>
      <div style={{ ...SUB, display: "flex", alignItems: "center", gap: 5, marginTop: 8 }}><Icon name="lock" size={12} color={C.textSub} />Only you see this day.</div>
      <div style={ROW}>
        <button type="button" onClick={function () { onStartForDay(t.routeId, t.when); }} style={GO}>Start a crew for that day</button>
        <button type="button" onClick={function () { onFindFor(t.routeId); }} style={ALT}>Find partners</button>
        {t.asked ? <button type="button" onClick={onSeeCrews} style={ALT}>Your crews</button> : null}
      </div>
    </section>;
  }
  const tone = next.set ? C.green : C.amber;
  return <section aria-label="Your next climb" data-cm-next-climb="some" style={BOX}>
    <Eyebrow />
    <Head tile={<Tile day={next.when} tone={tone} />} title={next.name}>
      {next.set && next.when ? <Chip icon="check" color={C.green} bg={C.greenChip}>Locked in</Chip> : next.when ? <Chip icon="clock" color={C.amber} bg={C.amberBg}>Proposed</Chip> : null}
      <span style={SUB}>{next.set && next.when ? fmtDay(next.when) : next.when ? fmtDay(next.when) + " · no day agreed yet" : "No day picked yet"}</span>
    </Head>
    <div style={ROW}>
      <button type="button" onClick={() => onOpenCrew(next.crewId)} style={GO}>Open crew</button>
      {next.more > 0 ? <button type="button" onClick={onSeeCrews} style={ALT}>{"All crews · " + (next.more + 1)}</button> : null}
    </div>
  </section>;
}
