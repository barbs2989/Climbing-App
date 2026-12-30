// START A CREW AT AN AREA — a crag SESSION (0302): "Hellgate on Saturday, sport, three of us". Lazy, like
// the other sheets; rendered from App behind React.lazy + Suspense when `startCrew` holds a payload.
//
// A crew has ONE place, a route or an area. The route half already has its entry points (a saved
// climb in the Crews tab's picker, a friend's shared objective, the invite dialog); this sheet is the
// area half: the area page's "Start a crew here", the Crews tab's "At an area…", a past crew's "…or an
// area". It collects what the database demands of an area crew (the area and the session's discipline)
// and what a session needs to be joinable (a day, a size), then hands `formCrew` a place.
import PopupFrame from "../src/components/PopupFrame.tsx";
import { knotHead } from "./accents.js";
import { createPortal } from "react-dom";
import { SOLID_LEDGE } from "./buttonStyles.js";
import { useState } from "react";
import { POP_CLOSE } from "./popupChrome.js";
import { discLabel } from "./discLabels.js";
import { crewSpotsLine } from "./crewSpots.js";
import { partySizeHint } from "./partySize.js";
import { C, CRAG_CATS, SL, crewMax, localYmd, pubName } from "../ClimbMatchCore.jsx";
import AreaPlacePicker, { crewAreaRefusal } from "../src/components/AreaPlacePicker.tsx";
import Av from "../src/components/Av.tsx";

const CRAG_SET = new Set(CRAG_CATS);

export default function StartCrewSheet({ payload, uid, onClose, onStart, notify }) {
  const p = payload || {};
  const [area, setArea] = useState(p.area && p.area.id ? { id: p.area.id, name: p.area.name || p.area.id, areaType: p.area.areaType || p.area.area_type || null, disciplines: p.area.disciplines || [], parentName: p.area.parentName || null } : null);
  const firstDisc = (a) => { const d = (a && a.disciplines || []).find((x) => CRAG_SET.has(x)); return d || (p.disc && CRAG_SET.has(p.disc) ? p.disc : ""); };
  const [disc, setDisc] = useState(firstDisc(area));
  const [date, setDate] = useState(p.date || "");
  // Starts big enough for everyone picked; a smaller size is the organizer's choice (0703: the first to say yes are in).
  const partners = Array.isArray(p.partners) ? p.partners : [];
  const sizeFor = (d) => Math.min(12, Math.max(1 + partners.length, crewMax({ discipline: d })));
  const [cap, setCap] = useState(() => sizeFor(firstDisc(area) || "sport"));
  const [note, setNote] = useState("");
  // Private (0426): unlisted and invite only. A crew formed from a private group's members starts private.
  const [priv, setPriv] = useState(!!p.private);
  // WHERE is Partners › By Area's picker (AreaPlacePicker, owner 2026-12-16): any crag, canyon or range by name, or down the tree.
  const chip = (on, disabled) => ({ padding: "8px 12px", borderRadius: 20, border: "1px solid " + (on ?C.brand: C.border), background: on ? "transparent" : C.surface, color: disabled ? C.textMuted : on ?C.text: C.textSub, fontSize: 13, fontWeight: 700, cursor: disabled ? "default" : "pointer" });
  const field = { width: "100%", boxSizing: "border-box", padding: "12px 12px", borderRadius: 12, border: "1px solid " + C.field, background: C.bg, color: C.text, fontSize: 14 };
  const setPlace = (a) => { setArea(a ? { ...a, disciplines: [] } : null); const d = a ? firstDisc(a) : ""; if (d) { setDisc(d); setCap(sizeFor(d)); } };
  const pickDisc = (d) => { setDisc(d); setCap(sizeFor(d)); };
  const areaNo = area ? crewAreaRefusal(area.areaType) : null;
  // A day already gone files the crew under Past crews the moment it is made (2026-12-24 walk).
  const today = localYmd(), dayGone = !!date && date < today;
  const capN = Math.max(2, Math.min(12, Math.round(Number(cap)) || 4));
  const canStart = !!(area && area.id && !areaNo && disc && !dayGone);
  const start = () => {
    if (!canStart) { notify && notify(!area ? "Pick an area first" : areaNo ? "Pick a crag, canyon or range — " + area.name + " is " + (area.areaType === "peak" ? "a peak; start its crew from one of its climbs" : "too broad to meet at") : "Pick what the session is — sport, trad, bouldering…"); return; }
    onStart && onStart({ kind: "area", id: area.id, disc, name: area.name }, partners, { date: date || null, note: note.trim(), cap: capN, private: priv });
  };
  return createPortal(<PopupFrame C={C} kind="card" z={1200} padding="12px 8px" onClick={onClose} role="dialog" aria-label="Start a crew" aria-modal="true">
    <div onClick={(e) => e.stopPropagation()} style={{ background: C.surface, borderRadius: 16, width: "100%", maxWidth: 440, border: "1px solid " + C.border, overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 16px", borderBottom: "1px solid " + C.border }}><div style={{ color: C.text, fontSize: 18, fontWeight: 700, ...knotHead(C.brand) }}>{area ? "Start a crew at " + area.name : "Start a crew at an area"}</div><button onClick={onClose} style={POP_CLOSE} aria-label="Close">✕</button></div>
      <div style={{ padding: "12px 16px", maxHeight: "76vh", overflowY: "auto", overscrollBehavior: "contain" }}>
        <div style={{ fontSize: 13, color: C.textMuted, marginBottom: 12, lineHeight: 1.5 }}>A crag session: the crag, canyon or range you’re meeting at, what you’re climbing, and a day. {priv ? "Private: only the climbers you invite will see it." : "Climbers looking in Crews › Find at that area will find it."}</div>
        <SL>Where</SL>
        <div style={{ marginBottom: 12 }}><AreaPlacePicker value={area} onChange={setPlace} homeStateId={p.homeStateId || ""} /></div>
        <SL>What you’re climbing</SL>
        <div role="group" aria-label="Session type" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>{CRAG_CATS.map((d) => <button key={d} aria-pressed={disc === d} onClick={() => pickDisc(d)} style={chip(disc === d)}>{discLabel(d)}</button>)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
          <div><SL>Day (optional)</SL><input type="date" aria-label="Session day" min={today} aria-invalid={dayGone || undefined} value={date} onChange={(e) => setDate(e.target.value)} style={field} />{dayGone ? <div role="alert" style={{ fontSize: 12, color: C.red, marginTop: 4 }}>That day has passed. Pick today or later.</div> : null}</div>
          <div><SL>Crew size</SL><input type="number" min={2} max={12} aria-label="Crew size" value={cap} onChange={(e) => setCap(e.target.value)} style={field} />{(Number(cap) < 2 || Number(cap) > 12 || !Number.isInteger(Number(cap))) ? <div role="alert" style={{ fontSize: 12, color: C.red, marginTop: 4 }}>Pick a crew size from 2 to 12 — we’ll use {capN}.</div> : null}</div>
          {partySizeHint(disc) ? <div data-party-size="" style={{ gridColumn: "1 / -1", marginTop: -4, fontSize: 12, color: C.textMuted, lineHeight: 1.45 }}>{partySizeHint(disc)}</div> : null}
        </div>
        <SL>A line for the crew (optional)</SL>
        <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Swapping burns on the 5.11s, two spots" aria-label="Note for the crew" style={{ ...field, marginBottom: 12 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}><button type="button" aria-pressed={priv} onClick={() => setPriv((v) => !v)} style={{ ...chip(priv), flexShrink: 0 }}>{priv ? "Private" : "Listed"}</button><span style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.4 }}>{priv ? "Only the people invited can see who’s in it. It won’t be listed in Crews › Find." : "Climbers looking in Crews › Find can find it and ask to join."}</span></div>
        {partners.length ? <div style={{ marginBottom: 12 }}><SL>Inviting</SL><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{partners.map((c) => <span key={c.id} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: C.card, border: "1px solid " + C.border, borderRadius: 20, padding: "4px 12px 4px 4px", fontSize: 13, color: C.text }}><Av src={c.avatar} size={22} />{pubName(c)}</span>)}</div>{capN - 1 < partners.length ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>{crewSpotsLine(capN - 1)}</div> : null}</div> : null}
        <button onClick={start} disabled={!canStart} style={{ width: "100%", padding: "12px", borderRadius: 8, background: canStart ? C.actionSolid : C.surface,boxShadow:(canStart)?SOLID_LEDGE(C):"none", color: canStart ? C.onSolid : C.textMuted, fontSize: 14, fontWeight: 800, cursor: canStart ? "pointer" : "default", border: canStart ? "none" : "1px solid " + C.border }}>{partners.length ? "Start the crew and invite" : "Start the crew"}</button>
        {!uid ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.5 }}>Signed out, the crew is kept on this device only — sign in to let others find it.</div> : null}
      </div>
    </div>
  </PopupFrame>, document.body);
}
