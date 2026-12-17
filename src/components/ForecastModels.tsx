import { useState } from "react";
import type { ReactNode } from "react";
import { C, uTemp, uWind, uPrecip, uElev, uSnowfall } from "../../ClimbMatchCore.jsx";
import { BOX, MUTED, RETRY } from "../../lib/alpineConditionsShared.js";
import { MODEL_LABELS } from "../../lib/forecast.js";
import { LIMITS, modelMiddle, spreadOfRows } from "../../lib/alpineConditions.js";
import { clockHr } from "../../lib/HourTiles.jsx";
import LoadingRows from "./LoadingRows.tsx";
import Chevron from "./Chevron.tsx";
import ActionIcon from "./ActionIcon.tsx";

/* FORECAST MODELS, side by side (Windy audit, owner's note 2026-11-25: Windy lets you cross-reference several
   forecast models, the European ones especially). One day, one row per model -- ECMWF's 9 km run and its AI
   model, GFS, ICON, Canada's GEM, the UK Met Office -- with the forecast this card prints on top, so a climber
   can see for themselves whether the day is settled or the models split. The read is the same one behind the
   "Forecast models disagree" flag (fetchAlpineSpread); a failed read says nothing about agreement, and a field a
   model does not publish is a dash, never a zero. The alpine card explains the dashes under the table.
   Windy re-audit (2026-11-26): the table now does what Windy's compare leaves to the reader -- a MIDDLE row gives
   the range the flag is judged on, the one model the trim set aside at each end of a column is dimmed, a column
   that splits says so, gusts are coloured by the same limits the flags use, new snow sits under the rain, and
   "By hour" opens the day in 3-hour steps, one row per model, as Windy's Compare view does. */
export interface ForecastModelRow { model: string; hi: number | null; lo: number | null; gust: number | null; fl: number | null; rain: number | null; snow?: number | null; liquid?: number | null }
export interface ForecastModelHours { slots: { at: number; hr: number }[]; rows: { model: string; cells: { t: number | null; gust: number | null; rain: number | null; snow: number | null; liquid?: number | null }[] }[] }
export interface ForecastModelsProps {
  /** The heading row: a DayHead on the alpine card, a plain CardHead on the crag card. */
  head: ReactNode;
  /** modelDays(sp, date): one row per model that answered for the day. Ignored while `state` is not "ok". */
  rows: ForecastModelRow[];
  /** The day as this card prints it (the NBM blend): the first row, so the others read against it. */
  shown: { hi: number | null; lo: number | null; gust: number | null; rain: number | null; fl: number | null; snow?: number | null; liquid?: number | null } | null;
  /** "loading" until the read returns, "error" when it failed. */
  state: "loading" | "error" | "ok";
  /** Show the freezing-level column, new snow and alpine forecast note; a crag card leaves them out. */
  showFl: boolean;
  /** Where the models are read, as the note under the table finishes "Read at …": e.g. "the summit, 10,541 ft (Glacier Peak summit)". */
  where: string;
  /** The summit / mid-mountain switch (alpine card, a route with a camp or mid-route waypoint well below the top); null hides it. */
  at?: { sel: "top" | "mid"; onPick: (k: "top" | "mid") => void; top: string; mid: string } | null;
  /** True while the models are read at mid-mountain: the note says the flags above are still the top's. */
  atMid?: boolean;
  /** Reads the models again after a failed read. */
  onRetry: () => void;
  /** modelHours(sp, date): the day in 3-hour steps, for "By hour". */
  hours: ForecastModelHours | null;
  /** modelSpread(...).over for this day, the printed values included: the columns that split ("high", "gust", "rain", "fl"). */
  split: string[];
  /** ensembleDay(sp.ens, date): how sure the forecast is, from the ensemble runs; null when that read failed or misses the day. */
  ens: ForecastEnsembleDay | null;
}
export interface ForecastEnsembleDay { n: number; hi: number[]; gust: number[] | null; rain: number[] | null; wet: number | null; level: string; why: string[] }
const dash = "—";
const label = function (m: string) { return MODEL_LABELS[m as keyof typeof MODEL_LABELS] || m; };
// The colour a gust is drawn in: the same limits the flags use (LIMITS.gustCaution / gustWarn), so a colour and a flag never disagree.
const gustColor = function (g: number | null | undefined) { return g == null ? C.text : g >= LIMITS.gustWarn ? C.red : g >= LIMITS.gustCaution ? C.amber : C.text; };
// "9–28 mph", not "9 mph–28 mph": the unit once, when both ends carry the same one.
const span = function (a: string, b: string) { const ua = /^(.*?)\s*([^\d\s.,°"-]+)$/.exec(a), ub = /^(.*?)\s*([^\d\s.,°"-]+)$/.exec(b); return a === b ? a : ua && ub && ua[2] === ub[2] ? ua[1] + "–" + b : a + "–" + b; };
const WHY: Record<string, string> = { high: "the high", gust: "the gusts", rain: "whether it rains or snows at all" };
/* HOW SURE: the ensembles' read for the day (ensembleDay), in words -- never a coloured mark alone -- and why.
   CENTRED ON THE PRINTED FORECAST (accuracy audit 2026-12-02): the ensembles are read on a coarse 25 km grid, so their
   own middle can sit away from the forecast printed above -- at Leavenworth's valley crags 43-44 F against a printed
   38 F that NWS agreed with. What the runs measure well is how far they SPREAD, so each range is that spread laid
   around the printed value: the printed high plus the runs' P10 and P90 distance from their own middle.
   And the six models count too: where they split on the high, the gusts or the rain, the day is not "High". */
/* WHO SPLIT (review 2026-12-02): "The runs spread on the gusts" was printed when the 82 runs agreed and only the six
   models split, or only this forecast sat off them. Each reason now names its own source: the runs (e.why), the six
   models among themselves (`mSplit`), or this forecast off them (`split` minus `mSplit`), and a printed high 3 F or more
   outside 8 runs in 10 (RUNS_OFF_F) is never High either (Moby Grape and Whitney-Gilman read High 5 F above every run's P90). */
const RUNS_OFF_F = 3;
const andJoin = function (a: string[]) { return a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0]; };
function Confidence({ e, shown, split, mSplit }: { e: ForecastEnsembleDay; shown: { hi: number | null; gust: number | null } | null; split: string[]; mSplit: string[] }) {
  const sixSplit = ["high", "gust", "rain"].filter(function (k) { return split.indexOf(k) >= 0 && mSplit.indexOf(k) >= 0; });
  const offSix = ["high", "gust", "rain"].filter(function (k) { return split.indexOf(k) >= 0 && mSplit.indexOf(k) < 0; });
  const sh = shown ? shown.hi : null, offRuns = typeof sh === "number" && isFinite(sh) && (sh > e.hi[2] + RUNS_OFF_F || sh < e.hi[0] - RUNS_OFF_F);
  const level = e.level === "high" && (sixSplit.length || offSix.length || offRuns) ? "medium" : e.level;
  const tone = level === "high" ? C.green : level === "medium" ? C.amber : C.red, name = level === "high" ? "High" : level === "medium" ? "Medium" : "Low";
  const why = e.why.map(function (k) { return WHY[k] || k; });
  const more: string[] = [];
  if (sixSplit.length) more.push("The six models split on " + andJoin(sixSplit.map(function (k) { return WHY[k] || k; })) + ".");
  if (offSix.length) more.push("This forecast sits off the six models on " + andJoin(offSix.map(function (k) { return WHY[k] || k; })) + ".");
  if (offRuns && typeof sh === "number") more.push("This forecast’s high of " + uTemp(sh) + " sits outside 8 runs in 10.");
  const around = function (p: number[], at: number | null | undefined) { return typeof at === "number" && isFinite(at) ? [at + p[0] - p[1], at + p[2] - p[1]] : [p[0], p[2]]; };
  // A print outside the runs gets the runs' own range, not one laid around it (review 2026-12-02: two ranges in one box).
  const hi = offRuns ? [e.hi[0], e.hi[2]] : around(e.hi, shown ? shown.hi : null), gu = e.gust ? around(e.gust, shown ? shown.gust : null) : null;
  const read = ["the high"].concat(e.gust ? ["the gusts"] : [], e.wet != null ? ["the rain"] : []);
  const lines: string[] = ["Day’s high " + span(uTemp(hi[0]), uTemp(hi[1]))];
  if (gu) lines.push("Top gust " + span(uWind(Math.max(0, gu[0])), uWind(gu[1])) + " (1 run in 10 is stronger)");
  if (e.wet != null) lines.push(e.wet + "% chance of " + uPrecip(LIMITS.ensWetIn) + " or more");
  return <div style={{ border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", marginBottom: 10 }}>
    <div style={{ fontSize: 13, fontWeight: 800, color: C.text }}>{"Confidence: "}<span style={{ color: tone }}>{name}</span></div>
    <div style={{ fontSize: 12, color: C.textSub, marginTop: 2 }}>{(why.length ? "The runs spread on " + andJoin(why) + "." : "The runs agree on " + andJoin(read) + ".") + (more.length ? " " + more.join(" ") : "")}</div>
    <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12, color: C.text, lineHeight: 1.5 }}>{lines.map(function (l) { return <li key={l}>{l}</li>; })}</ul>
    <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 4 }}>{"From " + e.n + " runs of the European and American models, each started from slightly different weather. Each range is how far 8 runs in 10 spread, laid around this forecast" + (offRuns ? " (the high: the runs’ own, as this forecast sits outside them)" : "") + "."}</div>
  </div>;
}
export default function ForecastModels({ head, rows, shown, state, showFl, where, at, atMid, onRetry, hours, split, ens }: ForecastModelsProps) {
  const [byHour, setByHour] = useState(false);
  const temp = function (r: { hi: number | null; lo: number | null }) { return r.hi != null ? uTemp(r.hi) + (r.lo != null ? " / " + uTemp(r.lo) : "") : dash; };
  const fl = function (v: number) { return uElev(Math.round(v / 100) * 100); };
  const th = { fontSize: 10.5, color: C.textMuted, fontWeight: 700, textAlign: "left" as const, padding: "0 4px 4px 0", verticalAlign: "bottom" as const };
  const td = { fontSize: 12, color: C.text, padding: "5px 4px 5px 0", borderTop: "1px solid " + C.border, verticalAlign: "top" as const, overflowWrap: "anywhere" as const };
  const noGust = rows.some(function (r) { return r.gust == null; }), noFl = showFl && rows.some(function (r) { return r.fl == null; });
  const mid = modelMiddle(rows) as Record<string, { range: [number, number]; out: string[] }>;
  // Where the MODELS split among themselves (the middle row says "split"), and where only the printed value sits off
  // them (that row's cell says so instead): review 2026-12-02.
  const mSplit = ((spreadOfRows(rows, null) || { over: [] }) as { over: string[] }).over;
  const off = function (k: string) { return split.indexOf(k) >= 0 && mSplit.indexOf(k) < 0; };
  const offLine = <div style={{ fontSize: 10.5, color: C.amber, fontWeight: 700, marginTop: 1 }}>off the models</div>;
  // A cell the trim set aside: dimmed, so the eye goes to the middle of the models first.
  const isOut = function (k: string, m: string) { return !!mid[k] && mid[k].out.indexOf(m) >= 0; };
  /* An OUTLIER (a model outside the trimmed range) is drawn in the muted text colour, not at 55% opacity: opacity took the amber, red and blue figures to 2.4-3.5:1 on the card (check:axe, 2026-12-03), and the muted colour says the same thing at 6:1. Spread AFTER a cell's own colour, so it wins. */
  const dim = function (out: boolean) { return out ? { color: C.textMuted } : {}; };
  /* RAIN AND SNOW, told apart (owner 2026-12-16: "rain vs snow ... difficult to distinguish"). They were one blue total
     with a small blue "snow" line under it, the total counting melted snow as rain. Now each is its own line with its
     own icon, word and colour: a blue drop and "rain" for what falls as rain (the model's rain + showers, `liquid`),
     a white snowflake and "snow" for the new snow. A model that does not split them says "precip". A crag card
     (showFl false) prints no snow, so its one figure stays "rain", as it always read. */
  const wetLines = function (total: number | null | undefined, liquid: number | null | undefined, snow: number | null | undefined, out: boolean, size: number) {
    if (total == null) return <span>{dash}</span>;
    const snowOn = showFl && snow != null && snow >= 0.05, split = !showFl || liquid != null;
    const wetAmt = !showFl ? total : liquid != null ? liquid : total, wetOn = wetAmt >= 0.01;
    const line = function (icon: string, color: string, txt: string, bold: boolean) {
      return <div style={{ display: "flex", alignItems: "center", gap: 3, color: out ? C.textMuted : color, fontWeight: bold ? 700 : undefined, whiteSpace: "nowrap" }}><span aria-hidden="true" style={{ display: "inline-flex", flex: "none" }}><ActionIcon name={icon} size={size} color={out ? C.textMuted : color} /></span>{txt}</div>;
    };
    if (!wetOn && !snowOn) return <span style={{ color: out ? C.textMuted : C.textSub }}>dry</span>;
    return <>
      {wetOn ? line("drop", C.blue, uPrecip(wetAmt) + (split ? " rain" : " precip"), false) : null}
      {snowOn ? line("snowflake", C.text, uSnowfall(snow as number) + " snow", true) : null}
    </>;
  };
  const row = function (key: string, name: string, r: ForecastModelRow, bold: boolean) {
    const w = bold ? 800 : 400, m = r.model;
    return <tr key={key}>
      <th scope="row" style={{ ...td, fontWeight: bold ? 800 : 600, textAlign: "left" }}>{name}</th>
      <td style={{ ...td, fontWeight: w, ...dim(!bold && isOut("hi", m)) }}>{temp(r)}{bold && off("high") ? offLine : null}</td>
      <td style={{ ...td, fontWeight: w, color: gustColor(r.gust), ...dim(!bold && isOut("gust", m)) }}>{r.gust != null ? uWind(r.gust) : dash}{bold && off("gust") ? offLine : null}</td>
      <td style={{ ...td, fontWeight: w }}>{wetLines(r.rain, r.liquid, r.snow, !bold && isOut("rain", m), 12)}{bold && off("rain") ? offLine : null}</td>
      {showFl ? <td style={{ ...td, fontWeight: w, ...dim(!bold && isOut("fl", m)) }}>{r.fl != null ? fl(r.fl) : dash}</td> : null}
    </tr>;
  };
  // The MIDDLE row: each column's range after the trim, amber with "split" where the models split among themselves.
  const midCell = function (k: string, flagKey: string, f: (n: number) => string, note?: string) {
    const x = mid[k];
    if (!x) return <td style={{ ...td, color: C.textMuted }}>{dash}</td>;
    const s = mSplit.indexOf(flagKey) >= 0, a = f(x.range[0]), b = f(x.range[1]);
    const txt = span(a, b);
    return <td style={{ ...td, color: s ? C.amber : C.textSub, fontWeight: s ? 800 : 600 }}>{txt}{note ? <div style={{ fontSize: 10.5, fontWeight: 400, color: C.textMuted, marginTop: 1 }}>{note}</div> : null}{s ? <div style={{ fontSize: 10.5, marginTop: 1 }}>split</div> : null}</td>;
  };
  const anyOut = Object.keys(mid).some(function (k) { return mid[k].out.length > 0; });
  const hourTable = function (h: ForecastModelHours) {
    const cellTd = { fontSize: 11.5, color: C.text, padding: "5px 8px 5px 0", borderTop: "1px solid " + C.border, verticalAlign: "top" as const, whiteSpace: "nowrap" as const };
    return <div data-cm-scroll-x="" tabIndex={0} role="region" aria-label="Each forecast model by the hour" style={{ overflowX: "auto", overscrollBehavior: "contain", marginTop: 8, paddingBottom: 4 }}>
      <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
        <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{"Each forecast model in 3-hour steps, read at " + where}</caption>
        <thead><tr>
          <th scope="col" style={{ ...th, position: "sticky", left: 0, background: C.card, minWidth: 92 }}>Model</th>
          {h.slots.map(function (s) { return <th key={s.at} scope="col" style={{ ...th, whiteSpace: "nowrap", paddingRight: 8 }}>{clockHr(s.hr)}</th>; })}
        </tr></thead>
        <tbody>{h.rows.map(function (r) {
          return <tr key={r.model}>
            <th scope="row" style={{ ...cellTd, fontWeight: 600, textAlign: "left", position: "sticky", left: 0, background: C.card, whiteSpace: "normal" }}>{label(r.model)}</th>
            {r.cells.map(function (c, i) {
              return <td key={i} style={cellTd}>
                <div style={{ fontWeight: 700 }}>{c.t != null ? uTemp(c.t) : dash}</div>
                <div style={{ color: gustColor(c.gust) }}>{c.gust != null ? uWind(c.gust) : dash}</div>
                {wetLines(c.rain, c.liquid, c.snow, false, 11)}
              </td>;
            })}
          </tr>;
        })}</tbody>
      </table>
    </div>;
  };
  const pick = at ? <div role="group" aria-label="Where the models are read" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
    {(["top", "mid"] as const).map(function (k) {
      const on = at.sel === k;
      return <button key={k} onClick={function () { at.onPick(k); }} aria-pressed={on} style={{ minHeight: 44, padding: "8px 12px", borderRadius: 16, border: "1px solid " + (on ? C.blueDim : C.border), background: on ? C.blueBg : C.surface, color: on ? C.onSolid : C.textSub, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>{k === "top" ? at.top : at.mid}</button>;
    })}
  </div> : null;
  // Said ABOVE the table, not only in the note under it (owner 2026-12-16): which point, and how high.
  const whereLine = showFl ? <div style={{ fontSize: 12, color: C.textSub, marginBottom: 8 }}>{"Read at " + where + "."}</div> : null;
  return <div style={BOX}>
    {head}
    {pick}
    {whereLine}
    {state === "loading" ? <LoadingRows C={C} label="Loading the other forecast models…"/>
      : state === "error" ? <div><div style={MUTED}>Couldn’t load the other forecast models, so this says nothing about whether they agree.</div><button onClick={onRetry} style={RETRY}>Try again</button></div>
      : !rows.length ? <div style={MUTED}>The other forecast models don’t reach this day, so there is nothing to compare it with.</div>
      : <div>
        {ens ? <Confidence e={ens} shown={shown} split={split} mSplit={mSplit} /> : null}
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{"Each forecast model’s day, read at " + where}</caption>
          <thead><tr>
            <th scope="col" style={{ ...th, width: showFl ? "30%" : "36%" }}>Model</th>
            <th scope="col" style={th}>High / low</th>
            <th scope="col" style={th}>Top gust</th>
            <th scope="col" style={th}>{showFl ? "Rain / snow" : "Rain"}</th>
            {showFl ? <th scope="col" style={th}>Freezing level, avg</th> : null}
          </tr></thead>
          <tbody>
            {shown ? row("shown", "This forecast", { model: "shown", ...shown }, true) : null}
            {rows.map(function (r) { return row(r.model, label(r.model), r, false); })}
            {rows.length >= 2 ? <tr key="middle">
              <th scope="row" style={{ ...td, fontWeight: 700, textAlign: "left", color: C.textSub }}>Middle of the models</th>
              {midCell("hi", "high", function (v) { return uTemp(v); })}
              {midCell("gust", "gust", uWind)}
              {midCell("rain", "rain", function (v) { return uPrecip(v); }, showFl ? "rain + snow, as water" : undefined)}
              {showFl ? midCell("fl", "fl", fl) : null}
            </tr> : null}
          </tbody>
        </table>
        {hours && hours.slots.length && hours.rows.length ? <>
          <button onClick={function () { setByHour(!byHour); }} aria-expanded={byHour} style={{ marginTop: 8, minHeight: 44, width: "100%", background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span>{byHour ? "Hide the models by hour" : "See each model by hour"}</span><Chevron open={byHour} size={14} color={C.blue} />
          </button>
          {byHour ? hourTable(hours) : null}
        </> : null}
        {showFl ? <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 6 }}>
          {(atMid ? "Read partway up, not at the top: the flags above, and this card’s own forecast, are read at the top, so the “This forecast” row is left out here. " : "") + "Rain (the drop) is what falls as rain; snow (the snowflake) is the depth of new snow. The middle row counts both as water, snow melted down, which is what the models are compared on. When the models sit close together the forecast is more likely to hold; when they split, plan for the worse one." + (anyOut ? " The middle row leaves out the highest and lowest model in each column; those are dimmed." : "") + (noGust || noFl ? " A dash: that model does not publish " + (noGust && noFl ? "gusts or a freezing level" : noGust ? "gusts" : "a freezing level") + "." : "")}
        </div> : null}
      </div>}
  </div>;
}
