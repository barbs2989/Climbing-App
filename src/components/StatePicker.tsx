import { useCountries, useStates } from "../../lib/db";
import { useState } from "react";
import type { CSSProperties } from "react";
import { getPickedCountry, setPickedCountry } from "../../lib/climbsReturn.js";
import { useWideScreen } from "../../lib/wideLayout.js";
import { subdivisionNoun, countryOfArea } from "../../lib/countries";
import { SL } from "../../lib/areaBrowserParts.jsx";
import LoadingRows from "./LoadingRows.tsx";
import Chevron from "./Chevron.tsx";
import { FONT_DISPLAY, FONT_MONO } from "../../lib/fonts.js";
import { TYPE, RADIUS } from "../../lib/scale.js";
import type { C as Palette } from "../../ClimbMatchCore.jsx";

// ── state picker: exact match for the static "Pick a state" AreaBrowse ──
// The subdivision noun and the country an area sits in come from ./countries, shared with
// the add-a-climb and list/log pickers so the three cannot drift.

const LOOK = typeof location !== "undefined" ? new URLSearchParams(location.search).get("look") : null;
const PINS = typeof location !== "undefined" ? new URLSearchParams(location.search).get("pins") || "" : "";
export interface StatePickerState { id: string; name: string; route_count?: number | null }
export interface StatePickerProps {
  onPick: (state: StatePickerState) => void;
  C: typeof Palette;
}
export default function StatePicker({ onPick, C }: StatePickerProps) {
  const { data: countries, isLoading: lc, error: ec } = useCountries();
  const { data: states, isLoading, error, refetch } = useStates();
  // null = the climber has not chosen yet. The tab OPENS ON THE UNITED STATES (owner 2026-11-04: the
  // website's tab opened on two country chips over "Choose a country above" — an empty page; later
  // that day, from the competitor review, the phone too: it opened on two empty selects, and every
  // competitor opens on a list). Canada is one tap away in the select. Clicking the chosen country
  // still clears it (""), as before.
  // Kept for the visit (lib/climbsReturn.js): Back from a province reopens Canada, not the United States.
  const [countryId, setCountry] = useState<string | null>(getPickedCountry);
  const setCountryId = (id: string) => { setPickedCountry(id); setCountry(id); };
  const [sort, setSort] = useState<"az" | "most">("az");
  const wide = useWideScreen();
  const usId = countries ? (countries.find(c => c.name === "United States") || { id: "" }).id : "";
  // One country is not a choice, it is a dead tap — so skip the step until there are two.
  // The catalog ran on a single root for its whole life and would have shown a pointless
  // "pick a country" select the entire time.
  const only = countries && countries.length === 1 ? countries[0].id : null;
  // A country step that cannot LOAD must not GATE the step below it. `useCountries` has no
  // offline fallback while `useStates` does, so with a downloaded state the climber had the
  // whole catalog in IndexedDB and a greyed-out select in front of it: `country` is "" here,
  // and "" was in the state select's `disabled`. Storing countries would not help -- the
  // download filters `path cd st.path` (ltree `<@`), which stores the state and its
  // DESCENDANTS, and a country is an ancestor. Same reasoning as `only` one line up: when the
  // step cannot be offered it must not be required. `inCountry` already falls through to every
  // state when `country` is "", so the list below is correct as it stands.
  const noCountryStep = !!only || !!ec;
  const country = (countryId ?? usId) || only || "";
  const noun = subdivisionNoun(country);
  const inCountry = (states || []).filter((x: StatePickerState) => !country || countryOfArea(x) === country);
  // THE WEBSITE (lib/wideLayout.js): a desktop has the room to SHOW the regions instead of hiding
  // them in a select, the way Mountain Project's location directory does — the countries as
  // buttons (only when there are two or more) and every region as a card with its climb count.
  // Same data, same onPick, same loading and failure wording as the phone selects below.
  /* MOCKUP ONLY (2026-12-25): ?look=a|b|c draws a proposed website list so each can be photographed. */
  const look = LOOK;
  if (wide && look) {
    const H: CSSProperties = { fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 600, lineHeight: 1.15, letterSpacing: 0.7, textTransform: "uppercase" };
    const tab = (on: boolean): CSSProperties => ({ ...H, minHeight: 44, padding: "0 2px", background: "none", border: "none", borderBottom: "2px solid " + (on ? C.brand : "transparent"), borderRadius: 0, color: on ? C.text : C.textMuted, cursor: "pointer" });
    const sBtn = (on: boolean): CSSProperties => ({ minHeight: 44, padding: "0 2px", background: "none", border: "none", borderBottom: "2px solid " + (on ? C.brand : "transparent"), borderRadius: 0, color: on ? C.text : C.textMuted, fontSize: TYPE.md, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
    const hereW = (countries || []).find(c => c.id === country);
    const max = inCountry.reduce((m: number, x: StatePickerState) => Math.max(m, x.route_count || 0), 0);
    const sorted = sort === "most" ? inCountry.slice().sort((x: StatePickerState, y: StatePickerState) => (y.route_count || 0) - (x.route_count || 0) || x.name.localeCompare(y.name)) : inCountry;
    const cols = look === "b" ? 1 : 2;
    const r: CSSProperties = { width: "100%", minHeight: 48, display: "grid", gridTemplateColumns: cols === 1 ? "minmax(0,1fr) 180px 60px 14px" : "minmax(0,1fr) 36px 50px 12px", alignItems: "center", gap: cols === 1 ? 14 : 8, padding: "10px 2px", background: "none", border: "none", borderBottom: "1px solid " + C.borderLight, borderRadius: 0, cursor: "pointer", color: C.text, textAlign: "left", fontFamily: "inherit", breakInside: "avoid" };
    const one = (x: StatePickerState) => (
      <button key={x.id} onClick={() => onPick(x)} aria-label={x.name + (x.route_count != null ? ", " + x.route_count.toLocaleString() + (x.route_count === 1 ? " climb" : " climbs") : "")} style={r}>
        <span style={{ fontSize: TYPE.base, fontWeight: 700, overflowWrap: "break-word" }}>{x.name}</span>
        <span aria-hidden="true" style={{ height: 4, borderRadius: 2, background: C.borderLight, overflow: "hidden" }}>{max && x.route_count ? <span style={{ display: "block", height: "100%", width: Math.max(3, Math.round(x.route_count / max * 100)) + "%", background: C.brand, borderRadius: 2 }}/> : null}</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.sm, color: C.textSub, textAlign: "right", whiteSpace: "nowrap" }}>{x.route_count != null ? x.route_count.toLocaleString() : ""}</span>
        <span aria-hidden="true" style={{ display: "flex" }}><Chevron size={14} color={C.textMuted}/></span>
      </button>
    );
    const list = (xs: StatePickerState[]) => <div style={{ borderTop: "1px solid " + C.borderLight, columnCount: cols, columnGap: 28 }}>{xs.map(one)}</div>;
    const pins = look === "c" ? PINS.split(",").filter(Boolean) : [];
    const yours = sorted.filter((x: StatePickerState) => pins.indexOf(x.name) >= 0);
    const sub: CSSProperties = { fontSize: TYPE.xs, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: C.brand, margin: "18px 0 8px" };
    return (
      <div style={{ marginBottom: 14 }}>
        {only || !(countries && countries.length) ? <div role="heading" aria-level={2} style={{ ...H, color: C.text }}>{hereW ? hereW.name : `Pick a ${noun}`}</div>
          : <div role="radiogroup" aria-label="Country" style={{ display: "flex", gap: 24 }}>{countries.map(c => { const on = country === c.id; return <button key={c.id} role="radio" aria-checked={on} onClick={() => setCountryId(c.id)} style={tab(on)}>{c.name}</button>; })}</div>}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginTop: 6 }}>
          {hereW && hereW.route_count != null ? <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.sm, color: C.textMuted }}><span style={{ color: C.brand, fontWeight: 600 }}>{hereW.route_count.toLocaleString()}</span>{(hereW.route_count === 1 ? " climb" : " climbs") + (inCountry.length ? " in " + inCountry.length + " " + noun + (inCountry.length === 1 ? "" : "s") : "")}</div> : <span/>}
          <div role="group" aria-label="Sort" style={{ display: "flex", gap: 18 }}>
            <button onClick={() => setSort("az")} aria-pressed={sort === "az"} style={sBtn(sort === "az")}>A to Z</button>
            <button onClick={() => setSort("most")} aria-pressed={sort === "most"} style={sBtn(sort === "most")}>Most climbs</button>
          </div>
        </div>
        {isLoading ? <LoadingRows C={C} label={`Loading ${noun}s…`} style={{ marginTop: 8 }}/>
          : inCountry.length ? <div style={{ marginTop: 8 }}>{yours.length ? <><div style={{ ...sub, marginTop: 6 }}>{"Your " + noun + "s"}</div>{list(yours)}<div style={sub}>{"Every " + noun}</div></> : null}{list(sorted)}</div>
          : error ? <div style={{ color: C.red, fontSize: 12.5, marginTop: 8 }}>{"Couldn't load " + noun + "s — check your connection and try again."}</div>
          : <div style={{ color: C.textMuted, fontSize: 13, marginTop: 8 }}>{`No ${noun}s found`}</div>}
      </div>
    );
  }
  if (wide) {
    const card: CSSProperties = { textAlign: "left", background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 16px", cursor: "pointer", color: C.text };
    return (
      <div style={{ marginBottom: 14 }}>
        {only ? null : (
          <div style={{ marginBottom: 14 }}>
            <SL C={C}>Pick a country</SL>
            {lc ? <LoadingRows C={C} label="Loading countries…"/>
              : ec && !(countries && countries.length) ? <div style={{ color: C.red, fontSize: 12.5 }}>{"Couldn’t load countries — the " + noun + "s below are every one we have."}</div>
              : <div role="radiogroup" aria-label="Country" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{(countries || []).map(c => { const on = country === c.id; return <button key={c.id} role="radio" aria-checked={on} onClick={() => setCountryId(on ? "" : c.id)} style={{ padding: "9px 16px", borderRadius: 999, border: "1px solid " + (on ? C.blue : C.border), background: on ? C.blueBg : C.card, color: on ? C.onSolid : C.text, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{c.name}{c.route_count != null ? <span style={{ color: on ? C.blue : C.textMuted, fontWeight: 600 }}>{" · " + c.route_count.toLocaleString()}</span> : null}</button>; })}</div>}
          </div>
        )}
        <SL C={C}>{`Pick a ${noun}`}</SL>
        {!country && !noCountryStep ? <div style={{ color: C.textMuted, fontSize: 13 }}>{"Choose a country above to see its " + noun + "s."}</div>
          : isLoading ? <div style={{ color: C.textMuted, fontSize: 13 }}>{`Loading ${noun}s…`}</div>
          : inCountry.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 12 }}>{inCountry.map((s: StatePickerState) => <button key={s.id} onClick={() => onPick(s)} style={card}><div style={{ fontSize: 14.5, fontWeight: 700, overflowWrap: "anywhere" }}>{s.name}</div>{s.route_count != null ? <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3 }}>{s.route_count.toLocaleString() + (s.route_count === 1 ? " climb" : " climbs")}</div> : null}</button>)}</div>
          : error ? <div style={{ color: C.red, fontSize: 12.5 }}>{"Couldn't load " + noun + "s — check your connection and try again."}</div>
          : <div style={{ color: C.textMuted, fontSize: 13 }}>{`No ${noun}s found`}</div>}
        {error && states && states.length ? <div style={{ color: C.textMuted, fontSize: 12.5, marginTop: 8 }}>Couldn't refresh just now — showing the list from your last load.</div> : null}
      </div>
    );
  }
  // THE PHONE LIST (owner, 2026-12-02: "make it not look like AI slop"; mock-up approved). Fifty
  // identical bordered tiles two across became ONE ruled list: a name, a bar for how much climbing
  // the place holds (its route_count against the largest on the list -- nothing new is read), the
  // count in the mono face and a chevron. A to Z or Most climbs, the climber's pick. The two selects
  // stay, because check:ui drives them and the country one is the only way to another country, but
  // as one compact row instead of two headed blocks.
  const selStyle: CSSProperties = { width: "100%", minWidth: 0, minHeight: 44, WebkitAppearance: "none", appearance: "none", background: C.card, color: C.text, border: "1px solid " + C.field, borderRadius: RADIUS.md, padding: "10px 28px 10px 12px", fontSize: TYPE.base, fontWeight: 600, fontFamily: "inherit" };
  const head: CSSProperties = { fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 600, lineHeight: 1.15, letterSpacing: 0.7, textTransform: "uppercase", color: C.text };
  const rowStyle: CSSProperties = { width: "100%", minHeight: 48, display: "grid", gridTemplateColumns: "minmax(0,1fr) 72px 58px 14px", alignItems: "center", gap: 10, padding: "10px 2px", background: "none", border: "none", borderBottom: "1px solid " + C.borderLight, borderRadius: 0, cursor: "pointer", color: C.text, textAlign: "left", fontFamily: "inherit" };
  const sortBtn = (on: boolean): CSSProperties => ({ minHeight: 44, padding: "0 2px", background: "none", border: "none", borderBottom: "2px solid " + (on ? C.brand : "transparent"), borderRadius: 0, color: on ? C.text : C.textMuted, fontSize: TYPE.md, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  const rows = (list: StatePickerState[], pick: (x: StatePickerState) => void) => {
    const max = list.reduce((m, x) => Math.max(m, x.route_count || 0), 0);
    const sorted = sort === "most" ? list.slice().sort((x, y) => (y.route_count || 0) - (x.route_count || 0) || x.name.localeCompare(y.name)) : list;
    return <div style={{ borderTop: "1px solid " + C.borderLight }}>{sorted.map(x => (
      <button key={x.id} onClick={() => pick(x)} aria-label={x.name + (x.route_count != null ? ", " + x.route_count.toLocaleString() + (x.route_count === 1 ? " climb" : " climbs") : "")} style={rowStyle}>
        <span style={{ fontSize: TYPE.base, fontWeight: 700, overflowWrap: "anywhere" }}>{x.name}</span>
        <span aria-hidden="true" style={{ height: 4, borderRadius: 2, background: C.borderLight, overflow: "hidden" }}>{max && x.route_count ? <span style={{ display: "block", height: "100%", width: Math.max(3, Math.round(x.route_count / max * 100)) + "%", background: C.brand, borderRadius: 2 }}/> : null}</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: TYPE.sm, color: C.textSub, textAlign: "right", whiteSpace: "nowrap" }}>{x.route_count != null ? x.route_count.toLocaleString() : ""}</span>
        <span aria-hidden="true" style={{ display: "flex" }}><Chevron size={14} color={C.textMuted}/></span>
      </button>
    ))}</div>;
  };
  const here = (countries || []).find(c => c.id === country);
  const countryHint = lc ? "Loading countries…" : (countries && countries.length) ? "Select a country…" : ec ? "Couldn’t load countries" : "No countries found";
  const stateHint = !country && !noCountryStep ? "Choose a country first" : isLoading ? `Loading ${noun}s…` : inCountry.length ? `Select a ${noun}…` : error ? `Couldn’t load ${noun}s` : `No ${noun}s found`;
  /* THE TWO DROPDOWNS SIT SIDE BY SIDE ONLY WHEN BOTH CAN SHOW THEIR TEXT WHOLE (mobile audit, 2026-12-23). They were
     always two equal columns, so on a 360px phone the box read "Select a state.." and on a 320px one "United Sta..";
     "Select a province…" or "Choose a country first" was cut on every phone. A dropdown never grows for its chosen
     option, so the column's floor is the longer of the two texts (about 8.2px a character at the 16px these are
     drawn in, plus the 12px + 34px the box keeps for its edge and chevron); below that the pair stacks. */
  const pairMin = Math.round(Math.max((here ? here.name : countryHint).length, stateHint.length) * 8.2) + 50;
  const sortRow = <div role="group" aria-label="Sort" style={{ display: "flex", gap: 18, marginTop: 6 }}>
    <button onClick={() => setSort("az")} aria-pressed={sort === "az"} style={sortBtn(sort === "az")}>A to Z</button>
    <button onClick={() => setSort("most")} aria-pressed={sort === "most"} style={sortBtn(sort === "most")}>Most climbs</button>
  </div>;
  return (
    <div style={{ marginBottom: 14 }}>
      <div role="heading" aria-level={2} style={head}>{here ? here.name : `Pick a ${noun}`}</div>
      {here && here.route_count != null ? <div style={{ fontFamily: FONT_MONO, fontSize: TYPE.sm, color: C.textMuted, marginTop: 3 }}><span style={{ color: C.brand, fontWeight: 600 }}>{here.route_count.toLocaleString()}</span>{(here.route_count === 1 ? " climb" : " climbs") + (inCountry.length ? " in " + inCountry.length + " " + noun + (inCountry.length === 1 ? "" : "s") : "")}</div> : null}
      <div style={{ display: "grid", gridTemplateColumns: only ? "minmax(0,1fr)" : `repeat(auto-fit, minmax(min(100%, ${pairMin}px), 1fr))`, gap: 8, marginTop: 10 }}>
        {only ? null : (
          <select aria-label="Select a country" value={country} disabled={lc || !countries}
            onChange={e => setCountryId(e.target.value)}
            style={{ ...selStyle, cursor: lc || !countries ? "default" : "pointer" }}>
            <option value="">{countryHint}</option>
            {(countries || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {/* The placeholder used to fall back on `isLoading || !states`, so a FAILED load -- where
            isLoading is false but states is undefined -- left the control reading "Loading states…"
            forever, directly above the error message saying it could not load. Data outranks
            error: a failed REFETCH leaves the previous list intact, so only claim failure when
            there is nothing to show. Offline that is the common case, not a rare one. */}
        <select aria-label={`Select a ${noun}`} value="" disabled={isLoading || !states || (!country && !noCountryStep)} onChange={e => { const s = (states || []).find((x: StatePickerState) => x.id === e.target.value); if (s) onPick(s); }} style={{ ...selStyle, opacity: (country || noCountryStep) ? 1 : 0.55, cursor: isLoading || !states || (!country && !noCountryStep) ? "default" : "pointer" }}>
          <option value="">{stateHint}</option>
          {inCountry.map((s: StatePickerState) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {!country && !noCountryStep && countries && countries.length > 1 ? (
        <div style={{ marginTop: 14 }}>
          {sortRow}
          {rows(countries, c => setCountryId(c.id))}
        </div>
      ) : null}
      {(country || noCountryStep) && inCountry.length ? (
        <div style={{ marginTop: 14 }}>
          {sortRow}
          {rows(inCountry, onPick)}
        </div>
      ) : null}
      {isLoading ? <LoadingRows C={C} label="Loading states…" style={{marginTop: 8}}/> : null}
      {/* Same split: red is for "you have nothing", muted is for "this may be out of date".
          Telling someone to check their connection is useless advice when the list they
          asked for is already on screen and working. */}
      {error && !(states && states.length) ? <div style={{ color: C.red, fontSize: 12.5, marginTop: 8 }}>Couldn't load states — check your connection and try again.<button onClick={() => { void refetch(); }} style={{ display: "block", marginTop: 9, minHeight: 44, padding: "8px 14px", background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Try again</button></div> : null}
      {error && states && states.length ? <div style={{ color: C.textMuted, fontSize: 12.5, marginTop: 8 }}>Couldn't refresh just now — showing the list from your last load.</div> : null}
    </div>
  );
}
