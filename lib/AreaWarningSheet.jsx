// RAISE A WARNING on an AREA (0662, owner-approved 2026-12-09): a climber says something about the place that a
// climber walking in needs to know NOW and only for a while: a raptor closure, a loose block, a bad bolt, a locked
// gate, a washed-out road. Modelled on lib/AreaWrongSpot.jsx: an overlay portalled to document.body, the shared
// close chrome, 44px targets.
//
// Unlike a "Wrong place?" claim it SHOWS AT ONCE: `onSubmit` files one contributions row of kind 'area_warning'
// (lib/db.js submitAreaWarning) and the banner on this area, every area under it and every climb there reads it
// back, marked "Reported by a climber", never with a name. The owner's Review desk keeps it or takes it down. An
// end date is required (default 30 days, at most 180 after today), so a warning cannot go stale.
// The sheet claims "sent" only after that write resolves, and a signed-out climber gets a sign-in button, not a
// send (check:claims). The start is today's LOCAL date (localYmd), never the UTC one.
import { useState } from "react";
import { createPortal } from "react-dom";
import { POP_CLOSE } from "./popupChrome.js";
import { BTN, CHIP, INPUT, SOLID_FILL, SOLID_LEDGE } from "./buttonStyles.js";
import { localYmd } from "../ClimbMatchCore.jsx";
import { AREA_WARNING_KINDS, AREA_WARNING_MIN, AREA_WARNING_MAX, AREA_WARNING_DEFAULT_DAYS, AREA_WARNING_MAX_DAYS, addDaysYmd } from "./areaWarnings.js";

/** @param {{ area: { id: string, name?: string | null }, C: any, onClose: () => void, onSubmit: (w: { kind: string, text: string, starts: string, ends: string }) => Promise<boolean | null>, onSignIn?: (() => void) | null }} props */
export default function AreaWarningSheet({ area, C, onClose, onSubmit, onSignIn }) {
  const [today] = useState(() => localYmd());
  const [kind, setKind] = useState("");
  const [text, setText] = useState("");
  const [ends, setEnds] = useState(() => addDaysYmd(localYmd(), AREA_WARNING_DEFAULT_DAYS));
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState(null);
  const [needSignIn, setNeedSignIn] = useState(false);
  const name = (area && area.name) || "this area";
  const maxEnd = addDaysYmd(today, AREA_WARNING_MAX_DAYS);
  // One line: the database refuses a newline, so a pasted paragraph is folded into spaces as it is typed.
  const clean = text.replace(/[\r\n]+/g, " ").trim();
  const n = clean.length;
  const endOk = /^\d{4}-\d{2}-\d{2}$/.test(ends) && ends >= today && ends <= maxEnd;
  const canSend = !!area && !!kind && n >= AREA_WARNING_MIN && n <= AREA_WARNING_MAX && endOk && !busy;
  const lbl = { fontSize: 11, fontWeight: 700, color: C.label, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 4 };

  const send = async () => {
    if (!canSend || !onSubmit) return;
    setBusy(true); setErr(null); setNeedSignIn(false);
    try {
      const ok = await onSubmit({ kind, text: clean, starts: localYmd(), ends });
      if (ok) setSent(true);
    } catch (e) {
      if (e && e.code === "signed-out") setNeedSignIn(true);
      else setErr((e && e.message) || "Could not send that — check your connection and retry.");
    }
    setBusy(false);
  };

  return createPortal(<div role="dialog" aria-modal="true" aria-label={"Raise a warning about " + name} style={{ position: "fixed", inset: 0, background: C.scrimStrong, zIndex: 100000, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "72px 12px 32px", overflowY: "auto", overscrollBehavior: "contain" }}>
    <div style={{ background: C.surface, borderRadius: 18, width: "100%", maxWidth: 460, border: "1px solid " + C.border, maxHeight: "92vh", display: "flex", flexDirection: "column", overflowY: "auto", overscrollBehavior: "contain" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 16px", borderBottom: "1px solid " + C.border, flexShrink: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{sent ? "Warning raised" : "Raise a warning"}</div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>{"✕"}</button>
      </div>
      {sent ? <div style={{ padding: 16 }}>
        <div style={{ textAlign: "center", fontWeight: 700, fontSize: 15, color: C.text, marginBottom: 12 }}>{"It is on the page now"}</div>
        <div style={{ fontSize: 12.5, color: C.textSub, lineHeight: 1.55, marginBottom: 12 }}>{"Climbers see it on " + name + " and every climb there, marked as reported by a climber, until its end date. The owner reviews every warning and can take it down."}</div>
        <button onClick={onClose} style={{ ...BTN, width: "100%", ...SOLID_FILL(C), color: C.onSolid, border: "none" }}>Done</button>
      </div> : <div style={{ padding: 16 }}>
        <div style={{ fontSize: 12.5, color: C.textSub, lineHeight: 1.55, background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 12 }}>
          {"Something climbers at "}<b>{name}</b>{" need to know for now: a closure, a loose block, a bad bolt, a locked gate. It shows right away, marked as reported by a climber (never your name), and the owner reviews it."}
        </div>
        <div style={{ marginBottom: 14 }}>
          <div style={lbl} id="aw-kind">What kind?</div>
          <div role="group" aria-labelledby="aw-kind" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {AREA_WARNING_KINDS.map(([k, label]) => {
              const on = kind === k;
              return <button key={k} type="button" aria-pressed={on} onClick={() => setKind(k)} style={{ ...CHIP, minHeight: 44, background: on ? C.blueBg : C.surface, border: "1px solid " + (on ? C.blue : C.border), color: on ? C.text : C.textSub }}>{label}</button>;
            })}
          </div>
        </div>
        <div style={{ marginBottom: 14 }}>
          <div style={lbl}>What should climbers know?</div>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={AREA_WARNING_MAX + 20} aria-label="What should climbers know?" placeholder="e.g. Peregrines nesting on the main wall; the left side is closed until the chicks fledge." style={{ ...INPUT(C), resize: "vertical", minHeight: 76 }} />
          <div style={{ fontSize: 11, color: n > AREA_WARNING_MAX ? C.red : C.textMuted, marginTop: 4 }}>{n < AREA_WARNING_MIN ? "At least " + AREA_WARNING_MIN + " characters." : n + " of " + AREA_WARNING_MAX}</div>
        </div>
        <div style={{ marginBottom: 14 }}>
          <div style={lbl}>Show it until</div>
          <input type="date" value={ends} min={today} max={maxEnd} onChange={e => setEnds(e.target.value)} aria-label="Show the warning until" style={{ ...INPUT(C), minHeight: 44 }} />
          <div style={{ fontSize: 11, color: endOk ? C.textMuted : C.red, marginTop: 4 }}>{endOk ? "It stops showing after this day. At most " + AREA_WARNING_MAX_DAYS + " days." : "Pick a day from today to " + AREA_WARNING_MAX_DAYS + " days out."}</div>
        </div>
        {needSignIn ? <div style={{ background: C.amberBg, border: "1px solid " + C.amber + "55", borderRadius: 12, padding: "12px 12px", fontSize: 12.5, color: C.text, lineHeight: 1.5, marginBottom: 12 }}>
          {"Sign in to raise a warning. Nothing was sent."}
          {onSignIn ? <button onClick={onSignIn} style={{ ...BTN, width: "100%", marginTop: 8, ...SOLID_FILL(C), color: C.onSolid, border: "none" }}>Sign in</button> : null}
        </div> : null}
        {err ? <div role="alert" style={{ fontSize: 12.5, color: C.red, lineHeight: 1.45, marginBottom: 10 }}>{err}</div> : null}
        <button onClick={send} disabled={!canSend} style={{ ...BTN, width: "100%", minHeight: 44, background: canSend ? C.actionSolid : C.card, boxShadow: canSend ? SOLID_LEDGE(C) : "none", color: canSend ? C.onSolid : C.textMuted, border: "1px solid " + (canSend ? C.actionSolid : C.border), cursor: canSend ? "pointer" : "default" }}>{busy ? "Sending…" : "Send"}</button>
      </div>}
    </div>
  </div>, document.body);
}
