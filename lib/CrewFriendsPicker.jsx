// INVITE YOUR FRIENDS, SEVERAL AT ONCE (owner 2026-11-14: "when you click on invite a partner, there
// should be a feature to invite a friend that you have"). The Crew sheet used to list your accepted
// connections as "partners" with one "Invite to crew" button each; every tap closed the sheet and opened
// a one-person note dialog, so inviting three friends meant three round trips. This is a checklist of
// every friend not already on the crew, one optional shared note, and one "Invite N friends" button. It
// stays inside the sheet: the invited rows appear in the roster above as they are sent.
//
// A "friend" is an accepted row in `connections` (migration 0087) -- the same list the Partners tab and
// the friends sheet show. Anyone else is still found with the search below this picker.
import { useState } from "react";
import { C, pubFirst, pubName, profileDiscGrades, profileGradeRows } from "../ClimbMatchCore.jsx";
import { crewGradeFit, crewFitLabel, FIT_RANK } from "./crewFit.js";
import { BTN_SECONDARY, BTN_LINK, TEXT_TAP_INLINE, SOLID_FILL } from "./buttonStyles.js";
import Av from "../src/components/Av.tsx";
import ActionIcon from "../src/components/ActionIcon.tsx";

// `room`: how many more the crew's size limit allows (null = no limit). Ticks stop there, and Select all picks only
// that many -- the database refuses an invite past the limit (0415), so ticking more only promised invites that fail.
export default function CrewFriendsPicker({ friends, allAlreadyIn, disc, placeName, placeSub, grade, place = null, onInvite, room = null, unavailable = false, loading = false }) {
  const [picked, setPicked] = useState([]);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [q, setQ] = useState("");
  /* BEST FIT FIRST (lib/crewFit.js, owner 2026-11-23): friends who climb the crew’s discipline lead, then by how their grade sits against the climb; the order within a band is the order given. Nobody is hidden -- a friend is yours to invite. */
  const fitOf = f => place ? crewGradeFit(profileGradeRows(f), place) : null;
  const rankOf = f => (disc && f.disciplines && f.disciplines.indexOf(disc) >= 0 ? 0 : 10) + (function () { const x = fitOf(f); return x ? FIT_RANK[x.fit] : FIT_RANK.unknown; })();
  const list = (friends || []).map((f, i) => [f, i]).sort((a, b) => (rankOf(a[0]) - rankOf(b[0])) || (a[1] - b[1])).map(x => x[0]);
  // A friends read that is out or failed is not "no friends" (audit 2026-12-25).
  if (!list.length && (unavailable || loading) && !allAlreadyIn) {
    return <div role="status" style={{ background: C.card, border: "1px dashed " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 12, fontSize: 13, lineHeight: 1.45, color: unavailable ? C.amber : C.textMuted }}>{unavailable ? "Couldn’t load your friends. Check your connection, or search for a climber below." : "Loading your friends…"}</div>;
  }
  if (!list.length) {
    return <div style={{ background: C.card, border: "1px dashed " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>{allAlreadyIn ? "All your friends are on this crew" : "No friends to invite yet"}</div>
      <div style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.45, marginBottom: 8 }}>{allAlreadyIn ? "Search below to invite anyone else on ClimbMatch." : "Friends you add from Crews › Find show here, ready to invite in one tap. Search below for anyone on ClimbMatch."}</div>
    </div>;
  }
  const isOn = id => picked.indexOf(id) >= 0;
  /* EIGHT ROWS, THEN A NAME BOX (long-list audit, 2026-12-25): every friend was a row here, above the note and the Invite button, so 300 friends put the button 300 rows down. The best fits lead as before; whoever is ticked stays in view; a name typed finds anyone else. */
  const FRIEND_CAP = 8;
  const nameQ = q.trim().toLowerCase();
  const found = nameQ ? list.filter(f => (String(pubName(f) || "") + " " + String(f.username || "")).toLowerCase().indexOf(nameQ) >= 0) : list;
  const shown = found.length > FRIEND_CAP ? (function () { const on = found.filter(f => isOn(f.id)); return on.concat(found.filter(f => !isOn(f.id)).slice(0, Math.max(0, FRIEND_CAP - on.length))); })() : found;
  const hiddenN = found.length - shown.length;
  const capped = room != null;
  const atLimit = capped && picked.length >= room;
  const toggle = id => setPicked(p => isOn(id) ? p.filter(x => x !== id) : (capped && p.length >= room ? p : p.concat([id])));
  const allOn = picked.length > 0 && picked.length === (capped ? Math.min(room, list.length) : list.length);
  const chosen = list.filter(f => isOn(f.id));
  const where = placeName + (placeSub ? " on " + placeSub : "");
  const suggested = "Want to join my crew for " + where + "? " + (grade ? "It’s " + grade + ". " : "") + "Let me know!";
  const send = () => {
    if (!chosen.length) return;
    onInvite(chosen, note.trim());
    setPicked([]); setNote(""); setShowNote(false);
  };
  return <div style={{ marginBottom: 12 }}>
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
      <div style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5 }}>{"Your friends · " + list.length}</div>
      {list.length > 1 && (!capped || room > 1) ? <button type="button" onClick={() => setPicked(allOn ? [] : list.slice(0, capped ? room : list.length).map(f => f.id))} style={{ ...BTN_LINK(C), ...TEXT_TAP_INLINE, fontSize: 13 }}>{allOn ? "Clear" : "Select all"}</button> : null}
    </div>
    {capped ? <div style={{ fontSize: 12, fontWeight: 700, color: room > 0 && !atLimit ? C.textMuted : C.amber, marginBottom: 8 }}>{room <= 0 ? "The crew is full — raise its size above to invite anyone." : atLimit ? "That fills the crew — raise its size above to add more." : "Room for " + room + " more"}</div> : null}
    {list.length > FRIEND_CAP ? <input type="search" aria-label="Find a friend by name" value={q} onChange={e => setQ(e.target.value)} placeholder="Find a friend by name" style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", marginBottom: 8, borderRadius: 8, border: "1px solid " + C.field, background: C.card, color: C.text, fontSize: 14, fontFamily: "inherit", outline: "none" }} /> : null}
    <div role="group" aria-label="Your friends">
      {!shown.length ? <div role="status" style={{ fontSize: 13, color: C.textMuted, padding: "8px 2px 12px" }}>{"No friend matches “" + q.trim() + "”."}</div> : null}
      {shown.map(f => {
        const on = isOn(f.id);
        const fits = !!(disc && f.disciplines && f.disciplines.indexOf(disc) >= 0);
        const g = disc ? (profileDiscGrades(f).find(x => x[0] === disc) || [])[1] : null;
        const fit = fitOf(f);
        const fitTxt = fit && fit.fit !== "unknown" ? crewFitLabel(fit, place) : "";
        return <button key={f.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(f.id)} aria-disabled={!on && atLimit ? true : undefined} style={{ opacity: !on && (atLimit || (capped && room <= 0)) ? 0.5 : 1, width: "100%", display: "flex", alignItems: "center", gap: 12, minHeight: 52, boxSizing: "border-box", padding: "8px 12px", marginBottom: 8, borderRadius: 8, cursor: "pointer", textAlign: "left", background: on ? "transparent" : C.card, border: "1px solid " + (on ? C.brand : C.border), color: C.text }}>
          <span aria-hidden="true" style={{ width: 22, height: 22, flexShrink: 0, borderRadius: 8, border: "2px solid " + (on ? C.blue : C.textMuted), background: on ? C.blue : "transparent", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{on ? <ActionIcon name="check" size={13} color={C.onSolid} /> : null}</span>
          <Av src={f.avatar} size={32} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{pubName(f)}</span>
            {(fits || fitTxt || (g && g !== "N/A")) ? <span style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
              {g && g !== "N/A" ? <span style={{ fontSize: 12, color: C.textSub }}>{disc.charAt(0).toUpperCase() + disc.slice(1) + " " + g}</span> : null}
              {fits ? <span style={{ fontSize: 12, fontWeight: 700, color: C.green }}>{"✓ climbs " + disc}</span> : null}
              {fitTxt ? <span data-crew-fit={fit.fit} style={{ fontSize: 12, fontWeight: 700, color: fit.fit === "below" ? C.amber : C.textSub }}>{fitTxt}</span> : null}
            </span> : null}
          </span>
        </button>;
      })}
      {hiddenN > 0 ? <div style={{ fontSize: 12, color: C.textMuted, margin: "0 2px 8px" }}>{"and " + hiddenN + " more: " + (nameQ ? "keep typing to narrow it down" : "type a name above to find them")}</div> : null}
    </div>
    {chosen.length ? <div style={{ marginTop: 4 }}>
      {showNote ? <div style={{ marginBottom: 8 }}>
        <textarea aria-label="Note to the friends you invite" value={note} onChange={e => setNote(e.target.value.slice(0, 300))} rows={3} placeholder="Add a note (optional)" style={{ width: "100%", boxSizing: "border-box", padding: "9px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.card, color: C.text, fontSize: 13, resize: "vertical", fontFamily: "inherit" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 3 }}>
          <button type="button" onClick={() => setNote(suggested)} style={{ ...BTN_LINK(C), ...TEXT_TAP_INLINE, fontSize: 13 }}>Use suggested note</button>
          <span style={{ fontSize: 12, color: C.textMuted }}>{note.length + "/300"}</span>
        </div>
      </div> : <button type="button" onClick={() => setShowNote(true)} style={{ ...BTN_LINK(C), ...TEXT_TAP_INLINE, fontSize: 13, display: "block", marginBottom: 8 }}>+ Add a note</button>}
      <button type="button" onClick={send} style={{ ...BTN_SECONDARY(C), width: "100%", minHeight: 46, fontWeight: 800, ...SOLID_FILL(C), border: "1px solid " + C.actionSolid, color: C.onSolid }}>{chosen.length === 1 ? "Invite " + pubFirst(chosen[0]) : "Invite " + chosen.length + " friends"}</button>
    </div> : null}
  </div>;
}
