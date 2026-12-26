import { knotHead } from "../../lib/accents.js";
import { useState } from "react";
import { createPortal } from "react-dom";
import { C, SL, routePlace } from "../../ClimbMatchCore.jsx";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import { FONT_DISPLAY } from "../../lib/fonts.js";
import { BTN_MAIN } from "../../lib/buttonStyles.js";
import ClimbNameSearch from "./ClimbNameSearch.tsx";
import AreaPlacePicker, { crewAreaRefusal, type CrewArea } from "./AreaPlacePicker.tsx";

/** A saved list and the climbs on it a crew can be formed for — App's crewPickGroups(). */
export interface CreateCrewSheetPick {
  list: { id: string; name: string };
  rs: ReadonlyArray<{ id: string; name: string; grade?: string }>;
}

/** Past this many saved climbs the list offers a filter box. */
const FILTER_AT = 10;
/** How many saved climbs the list draws before the filter box has to find the rest. */
const SAVED_CAP = 10;

const ROW = { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 44, boxSizing: "border-box" as const, textAlign: "left" as const, padding: "8px 12px", borderRadius: 12, border: "1px solid " + C.border, background: C.card, color: C.text, fontFamily: "inherit", cursor: "pointer" };
const SUB = { display: "block", fontSize: 12, color: C.textMuted, marginTop: 1, overflowWrap: "anywhere" as const };

export interface SavedClimbListProps {
  picks: ReadonlyArray<CreateCrewSheetPick>;
  /** Climbs that already have an active crew of yours: listed, but not offered again. */
  formedIds?: ReadonlyArray<string>;
  onRoute: (routeId: string) => void;
  /** Every row off, e.g. until the group picker has someone picked. */
  disabled?: boolean;
  /** Shown instead of the list when nothing is saved. */
  emptyText?: string;
  /** Overrides the "From your saved climbs" heading and its line (the climb page's Start a crew offers one climb that may not be saved). */
  heading?: string;
  intro?: string;
}

/* YOUR SAVED CLIMBS, the one list every crew picker offers (owner 2026-11-14: "make it clear where that list comes from").
   The rows are crewPickGroups' order — My Objectives first, then each list you made, each climb once — under one sub-heading
   per list, with a line that says so. + Create a crew, Climb again with a past crew and Form a crew from a group all draw it. */
export function SavedClimbList({ picks, formedIds = [], onRoute, disabled = false, emptyText, heading, intro }: SavedClimbListProps) {
  const [q, setQ] = useState("");
  const total = picks.reduce((n, g) => n + g.rs.length, 0);
  const ql = q.trim().toLowerCase();
  const found = ql ? picks.map(g => ({ list: g.list, rs: g.rs.filter(r => (r.name || "").toLowerCase().includes(ql)) })).filter(g => g.rs.length) : picks;
  /* TEN ROWS AT MOST (long-list audit, 2026-12-25): every saved climb was a row, so a few hundred of them pushed the search under this list out of reach. The first ten show, in the same order; the filter box finds the rest by name. */
  const foundN = found.reduce((n, g) => n + g.rs.length, 0);
  let left = SAVED_CAP;
  const shown = foundN > SAVED_CAP ? found.map(g => { const rs = g.rs.slice(0, left); left -= rs.length; return { list: g.list, rs }; }).filter(g => g.rs.length) : found;
  const hiddenN = foundN - shown.reduce((n, g) => n + g.rs.length, 0);
  return <div>
    <SL>{heading || ("From your saved climbs" + (total ? " · " + total : ""))}</SL>
    <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, margin: "-4px 0 8px" }}>
      {intro ? intro : total ? "Every climb on your lists — My Objectives first, then each list you made. A climb on two lists shows once." : (emptyText || "Climbs you save to My Objectives or any of your lists show up here.")}
    </div>
    {total > FILTER_AT ? <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter your saved climbs" aria-label="Filter your saved climbs" style={{ width: "100%", boxSizing: "border-box", padding: "9px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.bg, color: C.text, marginBottom: 8, fontFamily: "inherit" }} /> : null}
    {shown.map(g => <div key={g.list.id} style={{ marginBottom: 12 }}>
      {g.list.name ? <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: C.label, margin: "0 2px 4px", overflowWrap: "anywhere" }}>{g.list.name}</div> : null}
      <div style={{ display: "flex", flexDirection: "column" }}>
        {g.rs.map(r => { const has = formedIds.includes(r.id); const off = has || disabled; const where = [r.grade, routePlace(r)].filter(Boolean).join(" · ");
          return <button key={r.id} type="button" disabled={off} onClick={() => onRoute(r.id)} style={{ ...ROW, padding: "8px 0", borderRadius: 0, border: "none", borderBottom: "1px solid " + C.borderLight, background: "none", cursor: off ? "default" : "pointer", color: off ? C.textMuted : C.text }}>
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{r.name}</span>{where ? <span style={SUB}>{where}</span> : null}</span>
            {has ? <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 700, color: C.textSub, border: "1px solid " + C.border, borderRadius: 20, padding: "2px 8px" }}>Crew formed</span> : null}
          </button>; })}
      </div>
    </div>)}
    {hiddenN > 0 ? <div style={{ fontSize: 12, color: C.textMuted, margin: "0 2px 8px" }}>{"and " + hiddenN + " more: " + (ql ? "keep typing to narrow it down" : "filter by name above to find them")}</div> : null}
    {ql && !shown.length ? <div style={{ fontSize: 12, color: C.textMuted }}>No saved climb by that name.</div> : null}
  </div>;
}

export interface CreateCrewSheetProps {
  picks: ReadonlyArray<CreateCrewSheetPick>;
  formedIds: ReadonlyArray<string>;
  onClose: () => void;
  /** `opts.private` is the Who can join? answer (true = just people you invite). */
  onRoute: (routeId: string, opts?: { private: boolean }) => void;
  /** Ask Who can join? at the top (the main + Create a crew). Left out, the sheet asks nothing. */
  askWhoCanJoin?: boolean;
  /** Who can join? opens on "Let others ask to join" (the route page's Find tab, whose Current crews lists it for the next climber). */
  defaultListed?: boolean;
  /** Passed to SavedClimbList: a heading and line for the list instead of "From your saved climbs". */
  listHeading?: string;
  listIntro?: string;
  /** A crag session through StartCrewSheet, at the area picked under By Area; the By Area choice is left out without it. */
  onArea?: (area: CrewArea) => void;
  /** Under By Route, search the whole catalog or browse to a climb (Partners › By Route's box), not only the saved ones. */
  findClimbs?: boolean;
  title?: string;
  subtitle?: string;
}

/* + CREATE A CREW, SECTIONED (owner 2026-11-14: "it needs to be sectioned out better"). It was a native select element whose optgroup
   labels are faint, so a crag session, every saved list and "find it in Climbs" read as one run of options. Climb again with a past
   crew opens it too, titled for those climbers.
   SEARCH BY, AS PARTNERS ASKS IT (owner 2026-12-16: "Searching for a crew by route and by area don't have the hierarchy selection
   like find partners does ... make the ui all consistent for finding a partner or crew by area and route"). The same heading and
   two-across buttons as Crews › Find's Search by. By Route: your saved climbs, then Partners › By Route's box -- any climb by name,
   the places that name matches, and Browse by area (country → state → crag → climb); it used to send the climber off to Climbs to
   save one first. By Area: Partners › By Area's picker (AreaPlacePicker), then on to the session sheet at that place. */
export default function CreateCrewSheet({ picks, formedIds, onClose, onRoute, onArea, findClimbs = false, askWhoCanJoin = false, defaultListed = false, listHeading, listIntro, title = "Create a crew", subtitle = "Pick where. You invite people once the crew exists." }: CreateCrewSheetProps) {
  const total = picks.reduce((n, g) => n + g.rs.length, 0);
  /* WHO CAN JOIN, ASKED ONCE HERE (owner 2026-11-14). A new crew used to be listed for anyone to ask to join
     ("Open crew — 1 spot left") without the organiser ever being asked. Default: just the people you invite.
     It stays changeable under the crew's ⋯ More. */
  const [invitesOnly, setInvitesOnly] = useState(!defaultListed);
  const pickRoute = (id: string) => onRoute(id, askWhoCanJoin ? { private: invitesOnly } : undefined);
  const [by, setBy] = useState<"route" | "area">("route"), [area, setArea] = useState<CrewArea | null>(null);
  const areaNo = area ? crewAreaRefusal(area.areaType) : null;
  const modes: ReadonlyArray<readonly ["route" | "area", string]> = onArea ? [["route", "By Route"], ["area", "By Area"]] : [];
  return createPortal(<div onClick={onClose} tabIndex={-1} onKeyDown={e => { if (e.key === "Escape") onClose(); }} role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, zIndex: 1150, background: C.scrimStrong, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
    <div onClick={e => e.stopPropagation()} style={{ background: C.surface, borderRadius: "16px 16px 0 0", border: "1px solid " + C.border, width: "100%", maxWidth: 520, padding: 16, boxSizing: "border-box", maxHeight: "90%", overflowY: "auto", overscrollBehavior: "contain" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text, ...knotHead(C.brand), overflowWrap: "anywhere" }}>{title}</div>
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2, paddingLeft: 12 }}>{subtitle}</div>
        </div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>

      {askWhoCanJoin ? <div role="radiogroup" aria-label="Who can join this crew?" style={{ marginBottom: 16 }}>
        <SL>Who can join?</SL>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {([[true, "Just people I invite", "Not listed. Only climbers you invite see it."], [false, "Let others ask to join", "Listed in Crews › Find. You approve each request."]] as const).map(([v, label, sub]) => {
            const on = invitesOnly === v;
            return <button key={label} type="button" role="radio" aria-checked={on} onClick={() => setInvitesOnly(v)} style={{ ...ROW, display: "block", textAlign: "left", minHeight: 64, background: on ? "transparent" : C.card, border: "1px solid " + (on ? C.brand : C.border), cursor: "pointer", color: C.text }}><span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>{(on ? "● " : "○ ") + label}</span><span style={SUB}>{sub}</span></button>;
          })}
        </div>
      </div> : null}

      {modes.length ? <div>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 18, lineHeight: 1.15, fontWeight: 600, color: C.text, letterSpacing: 0.7, textTransform: "uppercase", marginBottom: 12 }}>Search by</div>
        <div role="group" aria-label="Create a crew by" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16 }}>{modes.map(x => <button key={x[0]} type="button" onClick={() => setBy(x[0])} aria-current={by === x[0] ? "true" : undefined} style={{ padding: "8px 8px", borderRadius: 8, border: "1px solid " + (by === x[0] ? C.brand : C.border), background: by === x[0] ? "transparent" : C.surface, color: by === x[0] ? C.text : C.textSub, cursor: "pointer", fontSize: 13, fontWeight: 600 }}>{x[1]}</button>)}</div>
      </div> : null}

      {by === "area" && onArea ? <div>
        <SL>Where you’re meeting</SL>
        <AreaPlacePicker value={area} onChange={setArea} />
        <button type="button" disabled={!area || !!areaNo} onClick={() => { if (area && !areaNo) onArea(area); }} style={{ ...BTN_MAIN(C), width: "100%", minHeight: 44, marginTop: 12, opacity: area && !areaNo ? 1 : 0.5, cursor: area && !areaNo ? "pointer" : "default" }}>{area && !areaNo ? "Next: a session at " + area.name : "Pick a crag, canyon or range"}</button>
      </div> : <>
        <div style={{ marginBottom: findClimbs ? 16 : 0 }}><SavedClimbList picks={picks} formedIds={formedIds} onRoute={pickRoute} heading={listHeading} intro={listIntro} /></div>
        {findClimbs ? <div>
          <SL>{total ? "Any other climb" : "Any climb"}</SL>
          <ClimbNameSearch formedIds={formedIds} onPick={r => pickRoute(String(r.id))} />
        </div> : null}
      </>}
    </div>
  </div>, document.body);
}
