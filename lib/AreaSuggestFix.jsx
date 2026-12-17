// The edit sheet for an AREA — the area page's answer to the route page's SuggestFix, and since
// 2026-12-16 the SAME rows the route sheet shows for its crag or peak (AreaFactsGroup below; owner note:
// "when I click on edit ... on conditions, ie season, the ui looks different than when I do it on the
// overview page. It also doesn't show all of the other fields"). The Season, Faces, Rock, Walk in and
// parking pencils on a route page used to open THIS sheet, a flat list of nine boxes under another title,
// while every other pencil opened the route sheet's folding rows. Now the route sheet carries these rows
// as a group and this sheet draws that same group, so the two cannot drift apart again.
//
// Nine fields (lib/areaFields.js), the crag's parking pin among them (0378); each row shows the current value, the climber's own edit
// still awaiting review if there is one, and an input. One contributions row per changed field
// (area_id, route_id null, kind 'field'). Every edit is HELD for the owner (0319), like a route
// edit; on approval the database writes the areas column. The sheet says so in the route
// editor's words.
//
// `onSubmit(edits)` is App's: it owns the session, the login prompt and the toasts, so this
// sheet never claims a write it could not make (check:claims). It resolves to true when the
// rows were written. `area` may be null while a guard walks the overlay by name; the sheet
// then renders its fields with nothing to submit to.
import { tx } from "./tapWords.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AREA_EDIT_FIELDS, MONTH_ABBR, PIN_NAME_MAX, areaDraftLabel, areaEditsFrom, myPendingAreaEdits, monthsLabel } from "./areaFields";
import { uImp, uElev, SUB_LABEL } from "../ClimbMatchCore.jsx";
import Chevron from "../src/components/Chevron.tsx";
import CardHead from "../src/components/CardHead.tsx";
import { clickable } from "./clickable";
import { glowCard, noteBox } from "./accents.js";
import WaypointMapPicker from "../src/components/WaypointMapPicker.tsx";
import { ROCK_OPTIONS } from "./rockType";
import { POP_CLOSE } from "./popupChrome.js";
import { BTN, CHIP, INPUT, SOLID_FILL, SOLID_LEDGE } from "./buttonStyles.js";
import { useSession } from "../src/AuthContext.tsx";
import { useAreaContributions } from "./db";

// Kilometres between two points (haversine) — only to warn when a parking pin lands far from the crag.
function kmApart(a, b) {
  const r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLn = (b.lng - a.lng) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLn / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
const FAR_KM = 15;

// The words for the kind of place, as the group's heading says them.
const kindOf = (a) => a && a.area_type === "peak" ? "The peak" : a && a.area_type === "wall" ? "The wall" : a && a.area_type === "crag" ? "The crag" : "This area";

/**
 * The area's editable facts as FOLDING ROWS, drawn exactly as the route edit sheet draws its own (label,
 * the value on file or "Not set yet", a chevron; opened: your waiting edit, the hint, what is on the app
 * now, the input). The caller owns `vals` and reads what would be sent with areaEditsFrom().
 * @param {{ area: any, rows?: any[], myId?: string|null, C: any, vals: Record<string, any>, setVals: (fn: (p: Record<string, any>) => Record<string, any>) => void, problems?: Record<string, string>, focus?: string|null, onWithdraw?: ((id: string) => unknown)|null }} props
 */
export function AreaFieldRows({ area, rows, myId, C, vals, setVals, problems, focus, onWithdraw }) {
  const [open, setOpen] = useState({});
  const [takingBack, setTakingBack] = useState({});
  const a = area || {};
  const set = (k, v) => setVals(p => ({ ...p, [k]: v }));
  const input = INPUT(C);
  const imperial = uImp();
  // The parking pin's draft: strings while typed, so "47." is not refused mid-keystroke. It starts
  // from the pin on file, so the map opens where the car goes now and a move is one tap.
  const hasPin = a.parking_lat != null && a.parking_lng != null && isFinite(Number(a.parking_lat)) && isFinite(Number(a.parking_lng));
  const pin = vals.parking_pin || { lat: hasPin ? String(a.parking_lat) : "", lng: hasPin ? String(a.parking_lng) : "", name: "" };
  const setPin = (patch) => set("parking_pin", { ...pin, ...patch });
  const crag = a.lat != null && a.lng != null && isFinite(Number(a.lat)) && isFinite(Number(a.lng)) ? { lat: Number(a.lat), lng: Number(a.lng), name: a.name || "The crag" } : null;
  const pinWps = useMemo(() => { const la = Number(pin.lat), ln = Number(pin.lng); return pin.lat !== "" && pin.lng !== "" && isFinite(la) && isFinite(ln) ? [{ type: "Trailhead", name: pin.name || "Parking", lat: la, lng: ln }] : []; }, [pin.lat, pin.lng, pin.name]);
  const pinFar = crag && pinWps.length ? kmApart(crag, pinWps[0]) : 0;
  const mine = myPendingAreaEdits(rows, myId);
  // What would be SENT decides whether a row reads as changed: a draft equal to what is on file ("5000" over
  // "5,000 ft") is not an edit, and must not be painted as one (review, 2026-12-16).
  const sending = new Set(areaEditsFrom(vals, a, imperial).edits.map(e => e.field));
  return <>{AREA_EDIT_FIELDS.map((f, fi) => {
    // The elevation is stored in feet; the row reads in the climber's own unit.
    const cur = f.type === "elev" && f.cur(a) ? uElev(Number(a.elevation_ft)) : f.cur(a);
    const pend = mine.filter(r => r.field === f.k).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)))[0];
    const pendStr = pend ? (f.type === "months" ? monthsLabel(pend.value) : f.type === "elev" ? uElev(Number(pend.value)) : f.type === "int" ? String(pend.value) + " min" : f.fmt ? f.fmt(pend.value) : String(pend.value)) : "";
    const v = vals[f.k];
    const draft = areaDraftLabel(f, v, imperial);
    // A REFUSED VALUE CANNOT HIDE (review, 2026-12-16). A problem holds the whole sheet's Submit ("Fix the marked
    // field"), so its row stays open and says so in its summary: folded, half a parking pin read "Not set yet" and
    // nothing on the sheet was marked.
    const bad = !!(problems && problems[f.k]);
    const filled = sending.has(f.k) || bad;
    const isOpen = bad || (open[f.k] != null ? !!open[f.k] : (focus === f.k || !!pend));
    const shown = bad ? "Needs fixing" : filled ? draft : pend ? "Awaiting review: " + pendStr : (cur || "Not set yet");
    const dim = !filled && !pend && !cur;
    return <div key={f.k} id={"sf-section-area_" + f.k} style={{ marginTop: fi ? 9 : 0, paddingTop: fi ? 9 : 0, borderTop: fi ? "1px solid " + C.borderLight : "none", scrollMarginTop: 8 }}>
      <div {...clickable(() => setOpen(o => ({ ...o, [f.k]: !isOpen })))} aria-expanded={isOpen} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", userSelect: "none", padding: "8px 0", minHeight: 44, boxSizing: "border-box", minWidth: 0, maxWidth: "100%" }}>
        <span style={{ flex: "1 1 auto", minWidth: 0, fontSize: 12.5, fontWeight: 700, color: C.text, overflowWrap: "break-word" }}>{f.label}</span>
        <span style={{ flex: 1, minWidth: 72, textAlign: "right", fontSize: 11.5, color: bad ? C.amber : filled ? C.blue : (pend ? C.amber : (dim ? C.textMuted : C.textSub)), fontWeight: (filled || pend) ? 700 : 400, fontStyle: dim ? "italic" : "normal", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{shown}</span>
        <span style={{ flexShrink: 0, marginLeft: "auto", width: 24, height: 24, borderRadius: "50%", background: isOpen ? C.actionSolid : C.blueBg, border: "1px solid " + C.blueDim, display: "flex", alignItems: "center", justifyContent: "center", color: isOpen ? C.onSolid : "#fff", transition: "background .15s" }}><Chevron open={isOpen} size={14} color="currentColor" /></span>
      </div>
      {isOpen ? <div style={{ marginTop: 8 }}>
        {pend ? <div style={{ background: C.amberBg, border: "1px solid " + C.amber + "55", borderRadius: 8, padding: "8px 8px", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}><span style={{ flex: 1, minWidth: 0, fontSize: 11, color: C.text, lineHeight: 1.4, overflowWrap: "anywhere" }}>{"You suggested: "}<b>{pendStr}</b>{" — awaiting review by ClimbMatch. Sending another value replaces it."}</span>{onWithdraw && pend.id ? <button disabled={!!takingBack[f.k]} onClick={() => { if (takingBack[f.k]) return; setTakingBack(t => ({ ...t, [f.k]: true })); setTimeout(() => setTakingBack(t => ({ ...t, [f.k]: false })), 6000); onWithdraw(pend.id); }} aria-label={"Take back your waiting edit to " + f.label} style={{ flexShrink: 0, minHeight: 44, padding: "6px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.text, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{"Take back"}</button> : null}</div> : null}
        {f.type !== "pin" ? <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4, marginBottom: 7 }}>{tx(f.hint)}</div> : null}
        {cur ? <div style={{ marginBottom: 10, ...noteBox(null, C.surface) }}><div style={{ ...SUB_LABEL, marginBottom: 5 }}>{"On the app now"}</div><div style={{ fontSize: 12, color: C.textSub, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{cur}</div></div> : null}
        {f.type === "long" ? <textarea value={v || ""} onChange={e => set(f.k, e.target.value)} rows={3} maxLength={f.max} aria-label={f.label} style={{ ...input, resize: "vertical", minHeight: 76 }} /> : null}
        {f.type === "text" ? <><input value={v || ""} onChange={e => set(f.k, e.target.value)} maxLength={f.max} aria-label={f.label} style={input} list={"af-opts-" + f.k} />{f.k === "rock" ? <datalist id={"af-opts-" + f.k}>{ROCK_OPTIONS.map(o => <option key={o} value={o} />)}</datalist> : null}</> : null}
        {f.type === "int" ? <div style={{ display: "flex", alignItems: "center", gap: 8 }}><input value={v || ""} onChange={e => set(f.k, e.target.value)} inputMode="numeric" placeholder="Minutes" aria-label={f.label + " (minutes)"} style={Object.assign({}, input, { flex: 1, minWidth: 0 })} /><span aria-hidden="true" style={{ fontSize: 13, fontWeight: 700, color: C.textSub, flexShrink: 0 }}>minutes</span></div> : null}
        {f.type === "elev" ? <input value={v || ""} onChange={e => set(f.k, e.target.value)} inputMode="numeric" placeholder={imperial ? "In feet" : "In metres"} aria-label={f.label + (imperial ? " (feet)" : " (metres)")} style={input} /> : null}
        {f.type === "aspect" ? <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{f.opts.map(o => <button key={o} onClick={() => set(f.k, v === o ? "" : o)} aria-pressed={v === o} style={{ ...CHIP, border: "1px solid " + (v === o ? C.blue : C.border), background: v === o ? C.blueBg : C.card, color: v === o ? C.onSolid : C.textSub }}>{o === "varies" ? "Varies" : o}</button>)}</div> : null}
        {f.type === "months" ? <div style={{ display: "flex", gap: 3 }}>{MONTH_ABBR.map((m, i) => { const on = Array.isArray(v) && v.includes(i + 1); return <button key={m} onClick={() => set(f.k, on ? (v || []).filter(x => x !== i + 1) : [...(v || []), i + 1])} aria-pressed={on} aria-label={m} style={{ flex: 1, minWidth: 0, minHeight: 36, padding: 0, borderRadius: 8, border: "1px solid " + (on ? C.green : C.border), background: on ? C.greenBg : C.card, color: on ? C.green : C.textSub, fontSize: 10.5, fontWeight: 700, cursor: "pointer" }}>{m[0]}</button>; })}</div> : null}
        {f.type === "pin" ? <div>
          <WaypointMapPicker waypoints={pinWps} activeIdx={0} peakCoord={crag} peakType={a.area_type === "peak" ? "Summit" : "Crag"} tapHint={pinWps.length ? tx("Tap the map to move the parking pin") : tx("Tap the map where climbers park")} onPick={(la, ln) => setPin({ lat: la.toFixed(6), lng: ln.toFixed(6) })} />
          <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
            <input value={pin.lat} onChange={e => setPin({ lat: e.target.value })} inputMode="decimal" placeholder="Latitude" aria-label="Parking latitude" style={{ ...input, flex: 1, minWidth: 0 }} />
            <input value={pin.lng} onChange={e => setPin({ lng: e.target.value })} inputMode="decimal" placeholder="Longitude" aria-label="Parking longitude" style={{ ...input, flex: 1, minWidth: 0 }} />
          </div>
          <input value={pin.name} onChange={e => setPin({ name: e.target.value })} maxLength={PIN_NAME_MAX} placeholder={hasPin && a.parking_name && a.parking_name !== "Trailhead" ? "Name (now: " + a.parking_name + ")" : "Name, if it has one (e.g. Main lot)"} aria-label="Parking name (optional)" style={input} />
          <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.45, marginTop: 5 }}>{tx(f.hint)}</div>
          {pinFar > FAR_KM ? <div role="status" style={{ fontSize: 11.5, color: C.amber, lineHeight: 1.45, marginTop: 5 }}>{"This pin is " + Math.round(pinFar) + " km from the crag — check it is the right spot before sending."}</div> : null}
        </div> : null}
        {problems && problems[f.k] ? <div role="alert" style={{ fontSize: 11.5, color: C.amber, marginTop: 5 }}>{problems[f.k]}</div> : null}
      </div> : null}
    </div>;
  })}</>;
}

/**
 * The group card both sheets draw: a heading naming the place, one line saying whom an edit reaches when
 * the sheet was opened from a climb, then the rows. It reads the caller's own waiting edits itself, so
 * the route sheet needs only the area and somewhere to keep what was typed.
 * @param {{ area: any, C: any, vals: Record<string, any>, setVals: (fn: (p: Record<string, any>) => Record<string, any>) => void, problems?: Record<string, string>, focus?: string|null, fromClimb?: boolean, onWithdraw?: ((id: string) => unknown)|null }} props
 */
export function AreaFactsGroup({ area, C, vals, setVals, problems, focus, fromClimb, onWithdraw }) {
  const session = useSession();
  const myId = session && session.user ? session.user.id : null;
  const q = useAreaContributions(area && myId ? area.id : null);
  const a = area || {};
  return <div id="sf-section-area" style={{ background: C.card, ...glowCard(C.green, C.card), borderRadius: 12, padding: "4px 16px 16px", marginBottom: 18, scrollMarginTop: 8 }}>
    <div style={{ margin: "11px 0 2px" }}><CardHead tone={C.green}>{kindOf(a) + (a.name ? ": " + a.name : "")}</CardHead></div>
    {fromClimb ? <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.45, margin: "2px 0 6px" }}>{"These belong to the whole " + (a.area_type === "peak" ? "peak" : a.area_type === "wall" ? "wall" : "crag") + ", so an edit here shows on every climb on it."}</div> : null}
    <AreaFieldRows area={area} rows={q.data || []} myId={myId} C={C} vals={vals} setVals={setVals} problems={problems} focus={focus} onWithdraw={onWithdraw} />
  </div>;
}

export default function AreaSuggestFix({ area, field, C, onClose, onSubmit, onWithdraw }) {
  const scrollRef = useRef(null);
  const [vals, setVals] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null); // { n }
  const [err, setErr] = useState(null);
  useEffect(() => {
    if (!field || !scrollRef.current) return;
    // Scroll the FORM BODY to the field, not el.scrollIntoView(): that scrolls every scrollable ancestor too, the
    // dialog layer included, and on a short screen it carried the header -- and its ✕ -- up off the top.
    const t = setTimeout(() => { const box = scrollRef.current, el = box && box.querySelector("#sf-section-area_" + field); if (box && el instanceof HTMLElement) box.scrollTop = Math.max(0, el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 8); }, 80);
    return () => clearTimeout(t);
  }, [field]);
  const a = area || {};
  // What changed, validated against each field's limits. Unchanged and blank rows are skipped.
  const { edits, problems } = areaEditsFrom(vals, a, uImp());
  const canSubmit = !!area && edits.length > 0 && !Object.keys(problems).length && !busy;
  const submit = async () => {
    if (!canSubmit || !onSubmit) return;
    setBusy(true); setErr(null);
    try {
      // true = every row written. Otherwise App names the fields that WERE written: they leave the form, so a
      // retry does not send them again (that deletes and re-makes the waiting row, at the back of the queue).
      const r = await onSubmit(edits);
      if (r === true) setSent({ n: edits.length });
      else { const done = (r && r.sent) || []; if (done.length) setVals(p => Object.fromEntries(Object.entries(p).filter(kv => !done.includes(kv[0])))); setErr(done.length ? done.length + " sent for review; the rest was not sent. What you typed is still here." : "Not sent. What you typed is still here."); }
    } catch (e) { setErr((e && e.message) || "Could not save your suggestion — check your connection and retry."); }
    setBusy(false);
  };

  // THE WAY OUT CANNOT SCROLL AWAY (owner, 2026-11-18: "when trying to fill in info about areas there's no x out
  // button"). The header is sticky and painted over the parking-pin map's Leaflet panes; the footer holding Cancel
  // beside Submit never scrolls; Escape closes; and opening at a field scrolls only the form body (above).
  // The frame, title, intro, footer and thanks screen are the route sheet's own (src/components/SuggestFix.tsx).
  const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
  return createPortal(<div role="dialog" aria-modal="true" onKeyDown={onKey} aria-label={"Add or fix info for " + (a.name || "this area")} style={{ position: "fixed", inset: 0, background:C.scrimStrong, zIndex: 100000, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "72px 12px 32px", overflowY: "auto", overscrollBehavior: "contain" }}>
    <div style={{ background: C.surface, borderRadius: 18, width: "100%", maxWidth: 460, border: "1px solid " + C.border, overflowY: "auto", overscrollBehavior: "contain", maxHeight: "calc(100dvh - 106px)" /* the padding above and below: the card never runs past the window */, display: "flex", flexDirection: "column" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 1000 /* over the Leaflet panes of the map picker (400-700) */, background: C.surface, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "16px 16px", borderBottom: "1px solid " + C.border, flexShrink: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{sent ? "Thanks for contributing" : "Add or fix info"}</div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>{"✕"}</button>
      </div>
      {sent ? <div style={{ padding: 16 }}>
        <div style={{ fontSize: 40, textAlign: "center", marginBottom: 8 }}>{"✓"}</div>
        <div style={{ textAlign: "center", fontWeight: 700, fontSize: 15, color: C.text, marginBottom: 12 }}>{"Thanks — " + sent.n + " sent for review"}</div>
        <div style={{ background: C.amberBg, border: "1px solid " + C.amber + "55", borderRadius: 12, padding: "12px 12px", fontSize: 12.5, color: C.text, lineHeight: 1.55, marginBottom: 12 }}>{"ClimbMatch checks every edit before it goes on the page. You’ll be told when it’s checked, and credited as the contributor."}</div>
        <button onClick={onClose} style={{ ...BTN, width: "100%", ...SOLID_FILL(C), color:C.onSolid, border: "none" }}>Done</button>
      </div> : <div style={{ display: "contents" }}><div ref={scrollRef} style={{ position: "relative", minHeight: 0, padding: 16, overflowY: "auto", overscrollBehavior: "contain", flex: 1 }}>
        <div style={{ fontSize: 12.5, color: C.textSub, lineHeight: 1.55, background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 14 }}>{"Spotted something wrong or missing on "}<b>{a.name || "this area"}</b>{"? Fill in any fields below — leave the rest blank. Every edit is checked by ClimbMatch before it goes on the page, and you’ll be told when it is."}</div>
        <AreaFactsGroup area={area} C={C} vals={vals} setVals={setVals} problems={problems} focus={field} onWithdraw={onWithdraw} />
        {err ? <div role="alert" style={{ fontSize: 12.5, color: C.red, lineHeight: 1.45, marginBottom: 4 }}>{err}</div> : null}
      </div>
      <div style={{ flexShrink: 0, padding: "8px 16px 12px", borderTop: "1px solid " + C.border, background: C.surface }}>
        <div style={{ fontSize: 11.5, color: C.textMuted, textAlign: "center", marginBottom: 8, lineHeight: 1.4 }}>No need to fill everything. Add or fix only what you know.</div>
        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={onClose} disabled={busy} style={{ flex: 1, padding: 12, background: C.surface, color: C.textSub, border: "1px solid " + C.border, borderRadius: 8, fontSize: 14, cursor: busy ? "default" : "pointer", fontWeight: 600 }}>Cancel</button>
          <button onClick={submit} disabled={!canSubmit} style={{ flex: 2, padding: 12, background: canSubmit ? C.actionSolid : C.surface, boxShadow: canSubmit ? SOLID_LEDGE(C) : "none", color: canSubmit ? C.onSolid : C.textMuted, border: canSubmit ? "none" : "1px solid " + C.border, borderRadius: 8, fontSize: 14, cursor: canSubmit ? "pointer" : "default", fontWeight: 700 }}>{busy ? "Sending…" : edits.length > 1 ? "Submit " + edits.length + " updates" : edits.length ? "Submit update" : "Fill in any one field to submit"}</button>
        </div>
      </div></div>}
    </div>
  </div>, document.body);
}
