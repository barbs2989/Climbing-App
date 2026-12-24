// What a climber is TOLD when ClimbMatch Safety acts on them (0264), and how they answer back.
//
//   AccountStandingNotice -- shown on every tab while their account is suspended (or, for the hour a
//                            banned climber's last access token survives, banned): what happened,
//                            until when, and an Appeal button. The database already refuses their
//                            writes; this is the "statement of reasons" so the refusals make sense.
//   AppealSheet           -- one appeal form for an account or a piece of their content.
//
// The reason shown is the one the reviewer typed into set_account_standing(); the climber can read
// only their own row (RLS), so nothing here can show anybody else's standing.
import { useState } from "react";
import { createPortal } from "react-dom";
import { SOLID_LEDGE } from "./buttonStyles.js";
import { C, DLOCALE } from "../ClimbMatchCore.jsx";
import { useSession } from "../src/AuthContext.tsx";
import { useMyContributionStanding } from "./db";
import { USE_DB } from "./supabase";
import { openAppeal } from "./reportBus.js";
import { POP_CLOSE } from "./popupChrome.js";

export function AccountStandingNotice({ standing, onAppeal }) {
  if (!standing) return null;
  const banned = standing.status === "banned";
  let untilTxt = "";
  if (!banned && standing.until) {
    try { untilTxt = new Date(standing.until).toLocaleDateString(DLOCALE, { month: "short", day: "numeric", year: "numeric" }); } catch (_e) { untilTxt = String(standing.until).slice(0, 10); }
  }
  return <div role="status" style={{ margin: "0 0 12px", padding: "12px 16px", borderRadius: 12, border: "1px solid " + C.red, background: C.redBg, color: C.text }}>
    <div style={{ fontSize: 14, fontWeight: 800, color: C.red }}>{banned ? "Your account has been banned by ClimbMatch Safety" : "Your account is suspended" + (untilTxt ? " until " + untilTxt : "")}</div>
    <div style={{ fontSize: 12.5, color: C.textSub, marginTop: 4, lineHeight: 1.5 }}>
      {"Reason: " + (standing.reason || "breaking the Community Guidelines") + ". "}
      {banned ? "You can’t post, message or sign in again." : "Until then you can read, but you can’t post, message, comment, send friend requests or edit your profile."}
    </div>
    <button onClick={onAppeal} style={{ marginTop: 9, padding: "8px 13px", borderRadius: 8, border: "1px solid " + C.red, background: "transparent", color: C.red, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Appeal this decision</button>
  </div>;
}

// What a climber is told about their ROUTE-EDITING standing (0307–0309), at the top of the edit
// sheet: warned (edits still accepted), restricted (field edits refused until a date; flags still
// allowed) or banned from contributing (edits and flags refused). The reason is the one the owner
// typed into the rejection or the override; only the climber's own row is readable (RLS).
// The signed-in climber's own contribution standing, for a form that is not the edit sheet (Add a climb,
// Add an area). Since 0505 a restricted or banned contributor cannot propose a climb or an area either,
// so the form says so before they fill it in, with the same Appeal button.
export function MyContributionStandingNotice() {
  const sess = useSession();
  const uid = USE_DB && sess && sess.user ? sess.user.id : null;
  const q = useMyContributionStanding(uid);
  return <ContributionStandingNotice standing={(q && q.data) || null} what="Adding climbs and route editing" onAppeal={function () { openAppeal({ kind: "contributing", label: "your contributing standing" }); }} />;
}

export function ContributionStandingNotice({ standing, onAppeal, what = "Route editing" }) {
  if (!standing || standing.status === "ok") return null;
  const banned = standing.status === "banned", restricted = standing.status === "restricted";
  let untilTxt = "";
  if (restricted && standing.until) {
    try { untilTxt = new Date(standing.until).toLocaleDateString(DLOCALE, { month: "short", day: "numeric", year: "numeric" }); } catch (_e) { untilTxt = String(standing.until).slice(0, 10); }
  }
  const col = banned || restricted ? C.red : C.amber, bg = banned || restricted ? C.redBg : C.amberBg;
  const strikes = standing.strikes || 0;
  return <div role="status" style={{ margin: "12px 16px 0", padding: "12px 12px", borderRadius: 12, border: "1px solid " + col, background: bg, color: C.text }}>
    <div style={{ fontSize: 13.5, fontWeight: 800, color: col }}>
      {banned ? what + " is closed for your account" : restricted ? what + " is paused" + (untilTxt ? " until " + untilTxt : "") : "One of your contributions was turned down"}
    </div>
    <div style={{ fontSize: 12.5, color: C.textSub, marginTop: 4, lineHeight: 1.5 }}>
      {standing.reason ? "Reason: " + standing.reason + ". " : ""}
      {banned ? "Five of your edits were checked and not applied. You can’t suggest edits or flag details; you can appeal."
        : restricted ? "Three of your edits were checked and not applied. You can still flag a detail that looks wrong, and you can appeal."
        : strikes + " of 3 — after three turned-down edits, editing is paused for 90 days. Keep edits to what you have seen on the route."}
    </div>
    {(banned || restricted) && onAppeal ? <button onClick={onAppeal} style={{ marginTop: 9, padding: "8px 12px", borderRadius: 8, border: "1px solid " + col, background: "transparent", color: col, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Appeal this decision</button> : null}
  </div>;
}

export function AppealSheet({ target, busy, onClose, onSubmit }) {
  const [text, setText] = useState("");
  const isAccount = target && target.kind === "account";
  const what = isAccount ? "your account’s suspension" : (target && target.label) || "this removal";
  // Portalled, and over every page it opens from: at 1150 it drew UNDER a trip report (9900), a profile (9800)
  // and the topo viewer (9400), so Report there seemed to do nothing until that page was closed.
  return createPortal(<div onClick={busy ? undefined : onClose} tabIndex={-1} onKeyDown={e => { if (e.key === "Escape" && !busy) onClose(); }} role="dialog" aria-label={"Appeal " + what} aria-modal="true" style={{ position: "fixed", inset: 0, background:C.scrimStrong, zIndex: 100002, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "16px 12px", overflowY: "auto", overscrollBehavior: "contain" }}>
    <div onClick={e => e.stopPropagation()} style={{ background: C.surface, borderRadius: 18, width: "100%", maxWidth: 420, border: "1px solid " + C.border, overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "16px 16px", borderBottom: "1px solid " + C.border }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{"Appeal " + what}</div>
          <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45 }}>A person at ClimbMatch Safety reads every appeal and decides whether to reverse it.</div>
        </div>
        <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>✕</button>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginBottom: 6 }}>WHY SHOULD WE LOOK AGAIN?</div>
        <textarea aria-label="Why should ClimbMatch Safety look again?" value={text} onChange={e => setText(e.target.value)} maxLength={2000} rows={5} placeholder="What we got wrong, or context we didn’t have." style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.card, color: C.text, fontSize: 13, boxSizing: "border-box", resize: "vertical", minHeight: 100, outline: "none", fontFamily: "inherit", lineHeight: 1.5 }} />
      </div>
      <div style={{ padding: "12px 16px", borderTop: "1px solid " + C.border }}><button disabled={!text.trim() || busy} onClick={() => onSubmit(text.trim())} style={{ width: "100%", padding: 12, background: text.trim() && !busy ? C.actionSolid : C.border,boxShadow:(text.trim() && !busy)?SOLID_LEDGE(C):"none", color: text.trim() && !busy ? C.onSolid : C.textSub, border: "none", borderRadius: 8, fontSize: 15, cursor: text.trim() && !busy ? "pointer" : "default", fontWeight: 700 }}>{busy ? "Sending…" : "Send appeal"}</button></div>
    </div>
  </div>, document.body);
}
