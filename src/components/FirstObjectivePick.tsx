import { useState } from "react";
import { C } from "../../ClimbMatchCore.jsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { RADIUS, TYPE } from "../../lib/scale.js";
import { useFirstObjectiveIdeas, useRouteSearch } from "../../lib/db";
import { routePlaceDb } from "../../lib/areaBrowserShared.js";
import { shortGrade } from "../../lib/grade.js";
import { discLabel } from "../../lib/discLabels.js";
import ListState from "./ListState.tsx";

/** A climb the step can save: what its row prints, and the id an objective is saved under. */
export interface FirstObjective { id: string; name: string; grade: string; where: string }

export interface FirstObjectivePickProps {
  /** The home town picked from the town catalog (a places.id), or null when the climber typed a label of their own. */
  placeId: string | null;
  /** That town in words, for the heading line: "Leavenworth, WA". */
  home: string;
  /** The kinds of climbing picked two steps back (profile keys: "rock", "alpine"…). */
  discs: string[];
  /** The hardest rock grade and boulder grade given, as grade numbers; null leaves that kind uncapped. */
  caps: { rock: number | null; bouldering: number | null };
  picked: FirstObjective | null;
  onPick: (r: FirstObjective | null) => void;
}


/**
 * Setup's last question (owner 2026-12-25, the "alive and interactive" mock-ups): pick ONE climb you want to do, so a
 * new climber leaves setup with an objective. It offers up to four well-rated climbs near the home town, of the
 * kinds of climbing just picked and no harder than the grades just given (`useFirstObjectiveIdeas`), and a search
 * over the whole catalog for anything else. With no catalog town on file, or nothing found nearby, it is the
 * search alone. Picking only marks the row: the step's own button saves it. Reads core (`C`) at render time only.
 */
export default function FirstObjectivePick({ placeId, home, discs, caps, picked, onPick }: FirstObjectivePickProps) {
  const ideasQ = useFirstObjectiveIdeas(placeId, discs, caps, !!placeId);
  const ideas: FirstObjective[] = (ideasQ.data || []).map((r) => ({ id: r.id, name: r.name, grade: shortGrade(r.grade) || "", where: [r.place, r.discipline ? discLabel(r.discipline) : "", r.pitches && r.pitches > 1 ? r.pitches + " pitches" : ""].filter(Boolean).join(" · ") }));
  const noIdeas = !placeId || (ideasQ.isSuccess && !ideas.length);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const showSearch = searchOpen || noIdeas;
  const searchQ = useRouteSearch(showSearch ? q : "", 6);
  const found: FirstObjective[] = ((searchQ.data || []) as Array<{ id: string; name: string; grade?: string | null }>).map((r) => ({ id: r.id, name: r.name, grade: shortGrade(r.grade || "") || "", where: routePlaceDb(r) }));
  const row = (r: FirstObjective) => {
    const on = !!picked && picked.id === r.id;
    return <button key={r.id} onClick={() => onPick(on ? null : r)} aria-pressed={on} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", boxSizing: "border-box", minHeight: 60, padding: "12px 12px", borderRadius: RADIUS.lg, border: "1px solid " + (on ? C.brand : C.border), background: on ? C.orangeBg : "transparent", color: C.text, cursor: "pointer" }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: 20, lineHeight: 1.15, overflowWrap: "anywhere" }}>{r.name}</span>
        {r.where ? <span style={{ display: "block", fontSize: TYPE.sm, color: C.textSub, marginTop: 4, lineHeight: 1.4 }}>{r.where}</span> : null}
      </span>
      {r.grade ? <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.base, color: C.textSub, flexShrink: 0 }}>{r.grade}</span> : null}
    </button>;
  };
  const term = q.trim();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {placeId ? <ListState C={C} loading={ideasQ.isPending} loadingLabel={"Finding climbs near " + (home || "you") + "…"} rows={3}
        failed={ideasQ.isError} whenFailed="Couldn’t load climbs near you just now. Search for one below, or skip this for now." onRetry={() => { void ideasQ.refetch(); }}
        empty={!ideas.length} whenEmpty={<div style={{ fontSize: TYPE.md, color: C.textSub, lineHeight: 1.5 }}>No rated climbs of those kinds near {home || "your home town"} yet. Search for one you have in mind.</div>}>
        {() => <div role="group" aria-label="Climbs near you" style={{ display: "flex", flexDirection: "column", gap: 8 }}>{ideas.map(row)}</div>}
      </ListState> : null}
      {picked && !ideas.some((r) => r.id === picked.id) && !found.some((r) => r.id === picked.id) ? row(picked) : null}
      {showSearch ? <div style={{ marginTop: 4 }}>
        <label htmlFor="cm-onb-objective" style={{ display: "block", fontSize: TYPE.sm, color: C.label, fontWeight: 800, marginBottom: 8, letterSpacing: 0.5, textTransform: "uppercase" }}>Search every climb</label>
        <input id="cm-onb-objective" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A climb’s name — e.g. Outer Space" autoComplete="off" style={{ width: "100%", minHeight: 48, padding: "12px 16px", borderRadius: RADIUS.md, border: "1px solid " + C.field, background: C.card, color: C.text, fontSize: TYPE.title, boxSizing: "border-box", outline: "none" }} />
        {term ? <div style={{ marginTop: 8 }}><ListState C={C} loading={searchQ.isPending} loadingLabel={"Searching for “" + term + "”…"} rows={2}
          failed={searchQ.isError} whenFailed="Couldn’t search just now. Try again, or skip this for now." onRetry={() => { void searchQ.refetch(); }}
          empty={!found.length} whenEmpty={<div style={{ fontSize: TYPE.md, color: C.textSub, lineHeight: 1.5 }}>No climb by that name. Check the spelling, or skip this for now.</div>}>
          {() => <div role="group" aria-label="Search results" style={{ display: "flex", flexDirection: "column", gap: 8 }}>{found.map(row)}</div>}
        </ListState></div> : null}
      </div> : <button onClick={() => setSearchOpen(true)} style={{ alignSelf: "flex-start", background: "none", border: "none", color: C.blue, fontSize: TYPE.base, fontWeight: 700, cursor: "pointer", padding: "12px 4px", minHeight: 44 }}>Search for another climb</button>}
    </div>
  );
}
