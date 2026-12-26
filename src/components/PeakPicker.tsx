import { useState } from "react";
import { useCatalogAreaSearch } from "../../lib/db.js";
import { USE_DB } from "../../lib/supabase";
import { MOUNTAINS, fuzzyMatch } from "../../ClimbMatchCore.jsx";
import ListPage, { ListPageEmpty } from "./ListPage.tsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

/** A peak, as the pickers hand it on. */
export interface PickedPeak { id: string; name: string }
interface PeakHit { id: string; name?: string | null; area_type?: string | null; trail?: string[] }

export interface PeakPickerProps {
  C: typeof Palette;
  /** The peak being searched, or null while none is chosen. */
  value: PickedPeak | null;
  onPick: (p: PickedPeak | null) => void;
  /** The climber's saved peaks, offered as one-tap chips over the search. */
  savedPeaks?: ReadonlyArray<PickedPeak>;
  /** What the search box is for, read aloud ("Search for a peak to find partners on"). */
  label: string;
}

/* PICK A PEAK — Partners › A peak and Join a crew › By Peak (owner 2026-11-18: "allow users to find partners and crews
   by peaks as well. So probably needs by peak tab"). The catalog search every area picker uses (useCatalogAreaSearch,
   every state, the Climbs tab's spelling rules), kept to rows whose type is peak; saved peaks sit above it as chips. */
const LIM = 40, CHIPS = 3;
export default function PeakPicker({ C, value, onPick, savedPeaks, label }: PeakPickerProps) {
  const [q, setQ] = useState("");
  const [allOpen, setAllOpen] = useState(false);
  const [allQ, setAllQ] = useState("");
  const searchQ = useCatalogAreaSearch(USE_DB ? q : "", LIM, "peak");
  const dbHits: PeakHit[] = ((searchQ.data && searchQ.data.rows) || []).filter((a: PeakHit) => a && a.id && a.area_type === "peak");
  const seedHits: PeakHit[] = !USE_DB && q.trim().length >= 2 ? MOUNTAINS.filter((m) => m.areaType === "peak" && (m.name || "").toLowerCase().includes(q.trim().toLowerCase())).slice(0, 12).map((m) => ({ id: String(m.id), name: m.name, area_type: "peak" })) : [];
  const hits = seedHits.concat(dbHits.filter((d) => !seedHits.some((x) => (x.name || "").toLowerCase() === (d.name || "").toLowerCase())));
  const chip = (on: boolean) => ({ minHeight: 36, padding: "8px 12px", borderRadius: 20, border: "1px solid " + (on ?C.brand: C.border), background: on ? "transparent" : C.surface, color: on ?C.text: C.textSub, fontSize: 13, fontWeight: 700, cursor: "pointer", maxWidth: "100%", overflowWrap: "anywhere" as const });
  if (value) return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, background:C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "8px 12px", marginBottom: 12 }}>
      <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, color: C.blue, overflowWrap: "anywhere" }}>{"Searching " + value.name}</span>
      <button type="button" onClick={() => { onPick(null); setQ(""); }} style={{ minHeight: 36, background: C.surface, border: "1px solid " + C.border, color: C.textSub, borderRadius: 8, padding: "8px 12px", fontSize: 13, cursor: "pointer", flexShrink: 0 }}>Change</button>
    </div>
  );
  const qOk = q.trim().length >= 2;
  const allQl = allQ.trim().toLowerCase();
  const allRows = (savedPeaks || []).filter((p) => !allQl || fuzzyMatch(allQl, p.name));
  return (
    <div style={{ marginBottom: 12 }}>
      {/* THREE CHIPS, THEN ONE BUTTON (long-list audit, 2026-12-26; the owner's own example: "finding crews by your peaks it could
          take too much room on the screen"). Every saved peak was a chip here, so forty saved peaks were a screen of chips
          above the search box and the results. Past four, the first three stay one tap away and the rest open as a page
          with a search box, as Your places does. */}
      {savedPeaks && savedPeaks.length ? <div role="group" aria-label="Your saved peaks" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>{(savedPeaks.length > CHIPS + 1 ? savedPeaks.slice(0, CHIPS) : savedPeaks).map((p) => <button key={p.id} type="button" onClick={() => onPick(p)} style={chip(false)}>{p.name}</button>)}{savedPeaks.length > CHIPS + 1 ? <button type="button" data-all-saved-peaks="" aria-haspopup="dialog" onClick={() => setAllOpen(true)} style={{ ...chip(false), color: C.blue }}>{"All " + savedPeaks.length + " saved peaks ›"}</button> : null}</div> : null}
      {allOpen && savedPeaks ? <ListPage title={"Your saved peaks · " + savedPeaks.length} onClose={() => { setAllOpen(false); setAllQ(""); }} search={{ value: allQ, onChange: setAllQ, label: "Search your saved peaks", placeholder: "Search your saved peaks" }}>
        {allRows.length ? allRows.map((p) => <button key={p.id} type="button" onClick={() => { setAllOpen(false); setAllQ(""); onPick(p); }} style={{ display: "block", width: "100%", textAlign: "left", minHeight: 52, padding: "12px 0", border: "none", borderBottom: "1px solid " + C.borderLight, background: "none", color: C.text, fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", overflowWrap: "anywhere" }}>{p.name}</button>) : <ListPageEmpty>{"None of your saved peaks match “" + allQ.trim() + "”."}</ListPageEmpty>}
      </ListPage> : null}
      <input value={q} onChange={(e) => setQ(e.target.value)} aria-label={label} placeholder="Search any peak — Rainier, Shuksan, Hood…" style={{ width: "100%", boxSizing: "border-box", padding: "12px 12px", borderRadius: 8, border: "1px solid " + C.field, background: C.surface, color: C.text, fontSize: 13 }} />
      {!q.trim() ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.5 }}>{savedPeaks && savedPeaks.length ? "Tap one of your saved peaks, or search for another." : "Type a peak’s name."}</div>
        : !qOk ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8 }}>Keep typing — at least two letters.</div>
        : USE_DB && searchQ.isError ? <div style={{ fontSize: 12, color: C.amber, marginTop: 8 }}>Couldn’t search peaks right now — check your connection and try again.</div>
        : !hits.length ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.5 }}>{USE_DB && searchQ.isPending ? "Searching…" : "No peak in the catalog is named “" + q.trim() + "”. Try part of the name."}</div>
        : <div style={{ marginTop: 8, maxHeight: 220, overflowY: "auto", overscrollBehavior: "contain" }}>{hits.map((a) => {
          const where = (a.trail || []).slice(-2).join(" › ");
          return <button key={a.id} type="button" onClick={() => { onPick({ id: a.id, name: a.name || "this peak" }); setQ(""); }} style={{ display: "block", width: "100%", textAlign: "left", minHeight: 44, padding: "8px 12px", borderRadius: 8, border: "1px solid " + C.border, background: C.card, color: C.text, cursor: "pointer", marginBottom: 4 }}>
            <span style={{ display: "block", fontSize: 13, fontWeight: 700, overflowWrap: "anywhere" }}>{a.name}</span>
            {where ? <span style={{ display: "block", fontSize: 12, color: C.textSub, overflowWrap: "anywhere" }}>{where}</span> : null}
          </button>;
        })}</div>}
    </div>
  );
}
