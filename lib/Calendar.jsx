// Moved out of ClimbMatchCore.jsx verbatim so it can load lazily, off the first-paint
// bundle. It is rendered only from App (ClimbMatch.jsx) behind React.lazy + Suspense.
//
// THE CALENDAR IS AN AGENDA (owner grilling 2026-12-02): a read-only answer to "what am I doing, and
// when". Every entry opens the place it is managed: a crew opens its card, a target day its climb, an
// event the group. One timeline under day headers, from today on, read from lib/calendarAgenda.js;
// the month grid above it (website AND phone) reads the same list. Nothing is created here: the
// "+ Create an event" button left with this redesign (events are a group's, made on its Events tab).
import { useEffect, useState } from "react";
import { glowCard } from "./accents.js";
import { FONT_DISPLAY } from "./fonts.js";
import { clickable } from "./clickable";
import { C, DLOCALE, SZ2, daysUntil } from "../ClimbMatchCore.jsx";
import Lbl from "../src/components/Lbl.tsx";
import ActionIcon from "../src/components/ActionIcon.tsx";
import DiscBadges from "../src/components/DiscBadges.tsx";
import { POP_BACK } from "./popupChrome.js";
import { HEAD_H, ZOOM, useWideScreen } from "./wideLayout.js";
import MonthGrid from "./MonthGrid.jsx";
import Chevron from "../src/components/Chevron.tsx";
import EmptyState from "../src/components/EmptyState.tsx";
import { downloadIcs } from "./ics.js";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fD = (d) => { try { return new Date(d+"T12:00:00").toLocaleDateString(DLOCALE,{weekday:"long",month:"short",day:"numeric"}); } catch (e) { return d; } };
const fShort = (d) => { try { return new Date(d + "T12:00:00").toLocaleDateString(DLOCALE, { weekday: "short", month: "short", day: "numeric" }); } catch (e) { return d; } };
const fT = (t) => { if (!t) return ""; const s = String(t); if (s.indexOf(":") < 0) return s; const p = s.split(":"); let H = +p[0]; if (isNaN(H)) return s; const ap = H >= 12 ? "PM" : "AM"; H = H % 12 || 12; return H + ":" + (p[1] || "00") + " " + ap; };
const rel = (d) => { const n = daysUntil(d); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : "In " + n + " days"; };
const addBtn = { flexShrink: 0, margin: "3px 0 3px auto", minHeight: 44, padding: "0 12px", borderRadius: 12, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 12.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 };

function StatusPill({ color, bg, children }) {
  return <span style={{ marginLeft: "auto", flexShrink: 0, fontSize: 11.5, fontWeight: 700, color, background: bg, padding: "1px 8px", borderRadius: 20 }}>{children}</span>;
}

function EventDate({ e, date }) {
  const dd = String(date || e.date || "").split("-");
  return <div style={{ flexShrink: 0, width: 46, textAlign: "center", borderRadius: 8, overflow: "hidden", border: "1px solid " + C.border }}><div style={{ background: e.accent || C.actionSolid, color: C.onBright, fontSize: 11, fontWeight: 800, letterSpacing: 0.4, padding: "2px 0", textTransform: "uppercase" }}>{MON[(+dd[1]) - 1]}</div><div style={{ fontSize: 18, fontWeight: 800, background: C.surface, padding: "3px 0" }}>{+dd[2]}</div></div>;
}

/* ON THE WEBSITE THE CALENDAR IS THE PAGE (owner, 2026-12-24: "you can only scroll if you are in the middle of
   the page"). It was the phone's fixed box laid over the column, scrolling inside itself, so the wheel over
   either side panel, the margins or the header moved nothing. Drawn in the page's own flow, as Help is, the
   WINDOW scrolls it, from wherever the mouse is. This hook opens it at its top, and closes onto the top of the
   page behind, as before: that page left the document, so its scroll offset went with it. The Menu that opened
   it may still have <body> pinned (lib/dialogA11y.js), where the offset to restore is held in body.top. */
function useOwnPageScroll(on) {
  useEffect(() => {
    if (!on) return undefined;
    if (document.body.style.position === "fixed") document.body.style.top = "0px";
    window.scrollTo(0, 0);
    return () => window.scrollTo(0, 0);
  }, [on]);
}

export default function Calendar({ items, unavailable, targetsUnavailable, loading, onClose, onOpenCrew, onOpenEvent, onOpenRoute, memberName }) {
  /* A real crew member's id is a uuid, which the old sample climbers never matched -- so this read "You, Climber". App resolves members (crewMemberById) and passes the name in; nobody is named when it cannot. */
  const nm = (id) => id === 0 ? "You" : ((memberName && memberName(id)) || null);
  const wide = useWideScreen();
  useOwnPageScroll(wide);
  const [day, setDay] = useState(null);
  const all = items || [];
  const shown = day ? all.filter((x) => x.date === day || (x.kind === "tentative" && (x.also || []).indexOf(day) >= 0)) : all;
  const mine = shown.filter((x) => x.kind !== "other");
  const others = shown.filter((x) => x.kind === "other");
  const days = [];
  const byDay = {};
  mine.forEach((x) => { const k = day || x.date; if (!byDay[k]) { byDay[k] = []; days.push(k); } byDay[k].push(x); });
  const anyFirm = all.some((x) => x.firm);

  const row = (x) => {
    if (x.kind === "crew") {
      const c = x.crew, r = x.route;
      const who = ["You"].concat((c.members || []).filter((m) => m.status === "confirmed" && m.climberId !== 0).map((m) => nm(m.climberId)).filter(Boolean));
      return <div key={x.key} style={{ background: C.card, ...glowCard(C.green, C.card), borderRadius: 12, marginBottom: 10, display: "flex", alignItems: "center", gap: 8, padding: "4px 12px 4px 0", flexWrap: "wrap" }}>
        <div {...clickable(() => onOpenCrew(c))} style={{ cursor: "pointer", padding: "8px 4px 8px 16px", flex: "1 1 220px", minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</span><DiscBadges route={r} sm /><StatusPill color={C.green} bg={C.greenBg}>{x.locked ? "Locked in" : "Day agreed"}</StatusPill></div>
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 6, display: "flex", flexWrap: "wrap", gap: "4px 12px" }}>{c.meetTime ? <span>{fT(c.meetTime)}</span> : null}{c.meetPlace ? <span><Lbl s={"📍 " + c.meetPlace} /></span> : null}<span>{who.join(", ")}</span></div>
        </div>
        <button onClick={() => downloadIcs({ title: "Climb " + r.name, date: x.date, location: r.name, description: (c.meetPlace ? "Meet at " + c.meetPlace + (c.meetTime ? " at " + fT(c.meetTime) : "") + ". " : "") + "Your ClimbMatch crew day.", uid: "crew-" + c.id + "-" + x.date })} aria-label={"Add " + r.name + " on " + fD(x.date) + " to your calendar"} style={addBtn}><ActionIcon name="download" size={14} color={C.text} />Add to calendar</button>
      </div>;
    }
    if (x.kind === "tentative") {
      const c = x.crew, r = x.route;
      return <div key={x.key} {...clickable(() => onOpenCrew(c))} style={{ background: C.bg, border: "1px dashed " + C.borderHi, borderRadius: 12, marginBottom: 10, padding: "12px 16px", cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</span><DiscBadges route={r} sm />{x.waitingOnMe ? <StatusPill color={C.amber} bg={C.amberBg}>Pick a day</StatusPill> : <StatusPill color={C.textMuted} bg={C.surface}>Not settled</StatusPill>}</div>
        <div style={{ fontSize: 12, color: C.textMuted, marginTop: 6, display: "flex", flexWrap: "wrap", gap: "4px 12px" }}>{(x.also || []).length ? <span>{"Proposed · or " + x.also.map(fShort).join(", ")}</span> : <span>Proposed</span>}<span>{x.confirmedN + "/" + x.rosterN + " confirmed"}</span></div>
      </div>;
    }
    if (x.kind === "target") {
      const r = x.route;
      return <div key={x.key} {...clickable(() => onOpenRoute && onOpenRoute(r))} style={{ display: "flex", alignItems: "center", gap: 12, background: C.card, border: "1px solid " + C.border, borderRadius: 12, marginBottom: 10, padding: "12px 12px", cursor: "pointer" }}>
        <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><ActionIcon name="target" size={18} color={C.textMuted} /></span>
        <div style={{ flex: 1, minWidth: 0 }}><div style={SZ2}>{r.name}</div><div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>{(r.grade ? r.grade + " · " : "") + "Your target day"}</div></div>
        <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={16} color={C.textMuted} /></span>
      </div>;
    }
    return eventRow(x, true);
  };

  const eventRow = (x, going) => {
    const e = x.event, gc = (e.going || []).length, cap = e.capacity || 0;
    return <div key={x.key} style={{ display: "flex", alignItems: "center", gap: 8, background: C.card, border: "1px solid " + C.border, borderRadius: 12, marginBottom: 10, padding: "4px 12px 4px 0", flexWrap: "wrap" }}>
      <div {...clickable(() => onOpenEvent && onOpenEvent(e.groupId, e.id))} style={{ display: "flex", gap: 12, alignItems: "center", flex: "1 1 220px", minWidth: 0, padding: "8px 4px 8px 12px", cursor: "pointer" }}>
        <EventDate e={e} date={x.date} />
        <div style={{ flex: 1, minWidth: 0 }}><div style={SZ2}>{e.title}</div><div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2, overflowWrap: "anywhere" }}>{(going ? "You’re going · " : "") + e.groupName + (e.time ? " · " + e.time : "") + " · " + gc + (cap ? " / " + cap : "") + " going"}</div></div>
        {going ? null : <span aria-hidden="true" style={{ display: "flex", flexShrink: 0 }}><Chevron size={16} color={C.textMuted} /></span>}
      </div>
      {going ? <button onClick={() => downloadIcs({ title: e.title || "Group event", date: e.date, location: e.place || e.location || "", description: e.groupName + (e.time ? " · " + e.time : ""), uid: "event-" + e.groupId + "-" + e.id })} aria-label={"Add " + (e.title || "this event") + " to your calendar"} style={addBtn}><ActionIcon name="download" size={14} color={C.text} />Add to calendar</button> : null}
    </div>;
  };

  const page = <>
    <div style={{ position: "sticky", top: wide ? HEAD_H / ZOOM : 0, background: C.surface, borderBottom: "1px solid " + C.border, padding: "calc(12px + env(safe-area-inset-top)) 16px 12px", display: "flex", alignItems: "center", gap: 12, zIndex: 2 }}><button title="Back" aria-label="Back" onClick={onClose} style={POP_BACK}>{"←"}</button><div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Calendar</div></div>
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "16px 16px 40px", color: C.text }}>
      {/* A failed crews read is NOT an empty calendar (review 2026-12-09): say so above whatever did load, in the rail's words. */(unavailable || targetsUnavailable) ? <div role="status" style={{ marginBottom: 14, padding: "12px 12px", borderRadius: 12, border: "1px solid " + C.amber, background: C.amberBg, color: C.amber, fontSize: 13, lineHeight: 1.45 }}>{unavailable && targetsUnavailable ? "Couldn’t load your crew days or target days just now. Some may be missing below." : unavailable ? "Couldn’t load your crew days just now. Crew climbs may be missing below." : "Couldn’t load your target days just now. Target days may be missing below."}</div> : null}
      {all.length ? <MonthGrid items={all} compact={!wide} day={day} onPickDay={setDay} onOpenCrew={onOpenCrew} onOpenEvent={onOpenEvent} onOpenRoute={onOpenRoute} /> : null}
      {day ? <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}><span style={{ fontSize: 13, fontWeight: 700, flex: 1 }}>{fD(day)}</span><button onClick={() => setDay(null)} aria-label="Show every day" style={{ minHeight: 44, padding: "0 16px", borderRadius: 20, border: "1px solid " + C.blue, background: C.blueBg, color: C.onSolid, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Show all</button></div> : null}
      {days.length ? days.map((k) => <section key={k} aria-label={fD(k)} style={{ marginBottom: 8 }}>
        {day ? null : <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}><span style={{ fontFamily: FONT_DISPLAY, fontSize: 16, lineHeight: 1.15, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.6 }}>{fD(k)}</span><span style={{ fontSize: 11.5, fontWeight: 700, color: daysUntil(k) <= 1 ? C.red : C.textMuted }}>{rel(k)}</span></div>}
        {byDay[k].map(row)}
      </section>) : (unavailable || targetsUnavailable) ? null : <div role="status">{/* ONE live region around both lines, so a screen reader hears loading END (review of #4363). A read still on its way is not an empty calendar (owner, 2026-12-09: on a slow database it said "Nothing on the calendar yet" for a climber with a crew day and a target day) */}{loading ? <EmptyState C={C} icon="calendar" style={{ marginBottom: 18 }}>Loading your calendar…</EmptyState> : <EmptyState C={C} icon="calendar" style={{ marginBottom: 18 }}>{day ? "Nothing of yours on this day." : (all.length ? "Nothing planned yet." : "Nothing on the calendar yet.") + " Agree a day with a crew, set a target day on an objective, or join a group event."}</EmptyState>}</div>}
      {others.length ? <div style={{ marginTop: 10 }}><div style={{ fontFamily: FONT_DISPLAY, fontSize: 16, lineHeight: 1.15, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8 }}>Other events</div>{others.map((x) => eventRow(x, false))}</div> : null}
      {anyFirm ? <div style={{ marginTop: 8, fontSize: 11.5, color: C.textMuted, display: "flex", alignItems: "center", gap: 8 }}><span style={{ flexShrink: 0, display: "inline-flex" }}><ActionIcon name="info" size={15} color={C.textMuted} /></span><span>ClimbMatch doesn’t send reminders.</span></div> : null}
    </div>
  </>;
  if (wide) return <div data-cm-calendar-page="" style={{ zoom: ZOOM, background: C.bg }}>{page}</div>;
  return (<div style={{ position: "fixed", inset: 0, background: C.bg, zIndex: 1100, overflowY: "auto", overscrollBehavior: "contain", maxWidth: 520, margin: "0 auto",boxSizing:"border-box" }}>{page}</div>);
}
