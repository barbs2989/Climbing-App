// "This looks wrong" without the right value (0307–0309): a note on one section of a route (every
// detail in it, 0704), on one detail, or on the whole route, that the owner reviews and resolves. Opened from the ⚑ Flag control beside a
// section (ConfChip), from a locked (high-confidence) field's pencil, and from the edit sheet.
//
// The sheet never applies a value: a flag lowers a medium field to low until it is resolved and
// never touches a high one, so it cannot be used to unlock a detail. One open flag per climber per
// detail; sending again replaces the note. Refusals come from the database with a sentence written
// for the climber (not signed in, banned from contributing, five a day).
import PopupFrame from "../src/components/PopupFrame.tsx";
import { useState } from "react";
import { SOLID_LEDGE } from "./buttonStyles.js";
import { createPortal } from "react-dom";
import { C } from "../ClimbMatchCore.jsx";
import { POP_CLOSE } from "./popupChrome.js";
import { knotHead } from "./accents.js";

const humanize = (k) => String(k || "").replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()).trim();

// The section's name as the page prints it, without a trailing count ("RAPPELS · 4").
/** @param {unknown} label */
export function flagSection(label) { return String(label == null ? "" : label).replace(/\s*·\s*\d.*$/, "").replace(/\s+/g, " ").trim(); }

export default function FlagRouteSheet({ target, busy, onClose, onSubmit }) {
  const [text, setText] = useState("");
  if (!target) return null;
  const what = target.covers ? flagSection(target.label) : target.field ? (target.label || humanize(target.field)) : "this route";
  const items = (target.covers && target.covers.items) || [];
  const can = text.trim().length >= 5 && !busy;
  return createPortal(<PopupFrame C={C} kind="card" z={100001} padding="72px 12px 32px" onClick={busy ? undefined : onClose} tabIndex={-1} onKeyDown={(e) => { if (e.key === "Escape" && !busy) onClose(); }} role="dialog" aria-modal="true" aria-label={"Flag " + what}>
    <div onClick={(e) => e.stopPropagation()} style={{ background: C.surface, borderRadius: 16, width: "100%", maxWidth: 460, border: "1px solid " + C.border, overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "16px 16px", borderBottom: "1px solid " + C.border }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.text, ...knotHead(C.brand) }}>{"Flag " + what}</div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>{"✕"}</button>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.55, marginBottom: 12 }}>
          {"Something on "}<b>{target.routeName || "this route"}</b>{target.field || target.covers ? " under " + what.toUpperCase() : ""}{" looks wrong and you don’t have the right value? Say what you saw. ClimbMatch will check it and fix the page, and you’ll be told when it is."}
        </div>
        {items.length ? <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, marginBottom: 12 }}>{"This flag covers the whole section: " + items.join(", ") + "."}</div> : null}
        <textarea aria-label="What looks wrong" value={text} onChange={(e) => setText(e.target.value.slice(0, 1000))} rows={4} placeholder="What looks wrong, and when you were there" style={{ width: "100%", boxSizing: "border-box", background: C.card, color: C.text, border: "1px solid " + C.field, borderRadius: 8, padding: "9px 12px", fontSize: 14, fontFamily: "inherit", resize: "vertical", lineHeight: 1.5 }} />
        <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4, textAlign: "right" }}>{text.length + " / 1000"}</div>
        <button disabled={!can} onClick={() => onSubmit(text.trim())} style={{ width: "100%", marginTop: 8, padding: 12, borderRadius: 8, border: "none", background: can ? C.actionSolid : C.surface,boxShadow:(can)?SOLID_LEDGE(C):"none", color: can ? C.onSolid : C.textMuted, fontSize: 14, fontWeight: 700, cursor: can ? "pointer" : "default" }}>{busy ? "Sending…" : "Send flag"}</button>
        <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 8 }}>A flag never changes the page by itself. If you know the right value, use Edit instead: a locked detail takes a correction when you say why. The name and the discipline can only be flagged.</div>
      </div>
    </div>
  </PopupFrame>, document.body);
}
