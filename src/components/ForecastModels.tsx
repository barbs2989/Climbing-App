import { useState } from "react";
import type { ReactNode } from "react";
import { C, uTemp, uWind, uPrecip, uElev, uSnowfall } from "../../ClimbMatchCore.jsx";
import { BOX, MUTED, RETRY } from "../../lib/alpineConditionsShared.js";
import { MODEL_LABELS } from "../../lib/forecast.js";
import { LIMITS, modelMiddle } from "../../lib/alpineConditions.js";
import { clockHr } from "../../lib/HourTiles.jsx";
import LoadingRows from "./LoadingRows.tsx";
import Chevron from "./Chevron.tsx";

/* FORECAST MODELS, side by side (Windy audit, owner's note 2026-11-25: Windy lets you cross-reference several
   forecast models, the European ones especially). One day, one row per model -- ECMWF's 9 km run and its AI
   model, GFS, ICON, Canada's GEM, the UK Met Office -- with the forecast this card prints on top, so a climber
   can see for themselves whether the day is settled or the models split. The read is the same one behind the
   "Forecast models disagree" flag (fetchAlpineSpread); a failed read says nothing about agreement, and a field a
   model does not publish is a dash with the reason under the table, never a zero.
   Windy re-audit (2026-11-26): the table now does what Windy's compare leaves to the reader -- a MIDDLE row gives
   the range the flag is judged on, the one model the trim set aside at each end of a column is dimmed, a column
   that splits says so, gusts are coloured by the same limits the flags use, new snow sits under the rain, and
   "By hour" opens the day in 3-hour steps, one row per model, as Windy's Compare view does. */
export interface ForecastModelRow { model: string; hi: number | null; lo: number | null; gust: number | null; fl: number | null; rain: number | null; snow?: number | null }
export interface ForecastModelHours { slots: { at: number; hr: number }[]; rows: { model: string; cells: { t: number | null; gust: number | null; rain: number | null; snow: number | null }[] }[] }
export interface ForecastModelsProps {
  /** The heading row: a DayHead on the alpine card, a plain CardHead on the crag card. */
  head: ReactNode;
  /** modelDays(sp, date): one row per model that answered for the day. Ignored while `state` is not "ok". */
  rows: ForecastModelRow[];
  /** The day as this card prints it (the NBM blend): the first row, so the others read against it. */
  shown: { hi: number | null; lo: number | null; gust: number | null; rain: number | null; fl: number | null; snow?: number | null } | null;
  /** "loading" until the read returns, "error" when it failed. */
  state: "loading" | "error" | "ok";
  /** Show the freezing-level column and the new snow (alpine); a crag card leaves them out. */
  showFl: boolean;
  /** Where the models are read, e.g. "at 10,781 ft". */
  where: string;
  /** Reads the models again after a failed read. */
  onRetry: () => void;
  /** modelHours(sp, date): the day in 3-hour steps, for "By hour". */
  hours: ForecastModelHours | null;
  /** modelSpread(...).over for this day: the columns that split ("high", "gust", "rain", "fl"). */
  split: string[];
  /** ensembleDay(sp.ens, date): how sure the forecast is, from the ensemble runs; null when that read failed or misses the day. */
  ens: ForecastEnsembleDay | null;
}
export interface ForecastEnsembleDay { n: number; hi: number[]; gust: number[] | null; rain: number[] | null; wet: number | null; level: string; why: string[] }
const dash = "—";
const label = function (m: string) { return MODEL_LABELS[m as keyof typeof MODEL_LABELS] || m; };
// The colour a gust is drawn in: the same limits the flags use (LIMITS.gustCaution / gustWarn), so a colour and a flag never disagree.
const gustColor = function (g: number | null | undefined) { return g == null ? C.text : g >= LIMITS.gustWarn ? C.red : g >= LIMITS.gustCaution ? C.amber : C.text; };
const wetColor = function (v: number | null | undefined) { return v != null && v >= 0.01 ? C.blue : C.text; };
// "9–28 mph", not "9 mph–28 mph": the unit once, when both ends carry the same one.
const span = function (a: string, b: string) { const ua = /^(.*?)\s*([^\d\s.,°"-]+)$/.exec(a), ub = /^(.*?)\s*([^\d\s.,°"-]+)$/.exec(b); return a === b ? a : ua && ub && ua[2] === ub[2] ? ua[1] + "–" + b : a + "–" + b; };
const WHY: Record<string, string> = { high: "the high", gust: "the gusts", rain: "whether it rains" };
/* HOW SURE: the ensembles' read for the day (ensembleDay), in words -- never a coloured mark alone -- and why. */
function Confidence({ e }: { e: ForecastEnsembleDay }) {
  const tone = e.level === "high" ? C.green : e.level === "medium" ? C.amber : C.red, name = e.level === "high" ? "High" : e.level === "medium" ? "Medium" : "Low";
  const why = e.why.map(function (k) { return WHY[k] || k; });
  const lines: string[] = ["Day’s high " + span(uTemp(e.hi[0]), uTemp(e.hi[2]))];
  if (e.gust) lines.push("Top gust " + span(uWind(e.gust[0]), uWind(e.gust[2])) + " (1 run in 10 is stronger)");
  if (e.wet != null) lines.push(e.wet + "% chance of " + uPrecip(LIMITS.ensWetIn) + " or more");
  return <div style={{ border: "1px solid " + C.border, borderRadius: 8, padding: "8px 10px", marginBottom: 10 }}>
    <div style={{ fontSize: 13, fontWeight: 800, color: C.text }}>{"Confidence: "}<span style={{ color: tone }}>{name}</span></div>
    <div style={{ fontSize: 12, color: C.textSub, marginTop: 2 }}>{why.length ? "The runs spread on " + (why.length > 1 ? why.slice(0, -1).join(", ") + " and " + why[why.length - 1] : why[0]) + "." : "The runs agree on the high, the gusts and the rain."}</div>
    <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12, color: C.text, lineHeight: 1.5 }}>{lines.map(function (l) { return <li key={l}>{l}</li>; })}</ul>
    <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 4 }}>{"From " + e.n + " runs of the European and American models, each started from slightly different weather. 8 runs in 10 land inside each range."}</div>
  </div>;
}
export default function ForecastModels({ head, rows, shown, state, showFl, where, onRetry, hours, split, ens }: ForecastModelsProps) {
  const [byHour, setByHour] = useState(false);
  const temp = function (r: { hi: number | null; lo: number | null }) { return r.hi != null ? uTemp(r.hi) + (r.lo != null ? " / " + uTemp(r.lo) : "") : dash; };
  const fl = function (v: number) { return uElev(Math.round(v / 100) * 100); };
  const th = { fontSize: 10.5, color: C.textMuted, fontWeight: 700, textAlign: "left" as const, padding: "0 4px 4px 0", verticalAlign: "bottom" as const };
  const td = { fontSize: 12, color: C.text, padding: "5px 4px 5px 0", borderTop: "1px solid " + C.border, verticalAlign: "top" as const, overflowWrap: "anywhere" as const };
  const noGust = rows.some(function (r) { return r.gust == null; }), noFl = showFl && rows.some(function (r) { return r.fl == null; });
  const mid = modelMiddle(rows) as Record<string, { range: [number, number]; out: string[] }>;
  // A cell the trim set aside: dimmed, so the eye goes to the middle of the models first.
  const isOut = function (k: string, m: string) { return !!mid[k] && mid[k].out.indexOf(m) >= 0; };
  const dim = function (out: boolean) { return out ? { opacity: 0.55 } : {}; };
  const snowLine = function (v: number | null | undefined) { return showFl && v != null && v >= 0.05 ? <div style={{ fontSize: 10.5, color: C.blue, marginTop: 1 }}>{uSnowfall(v) + " snow"}</div> : null; };
  const row = function (key: string, name: string, r: ForecastModelRow, bold: boolean) {
    const w = bold ? 800 : 400, m = r.model;
    return <tr key={key}>
      <th scope="row" style={{ ...td, fontWeight: bold ? 800 : 600, textAlign: "left" }}>{name}</th>
      <td style={{ ...td, fontWeight: w, ...dim(!bold && isOut("hi", m)) }}>{temp(r)}</td>
      <td style={{ ...td, fontWeight: w, color: gustColor(r.gust), ...dim(!bold && isOut("gust", m)) }}>{r.gust != null ? uWind(r.gust) : dash}</td>
      <td style={{ ...td, fontWeight: w, ...dim(!bold && isOut("rain", m)) }}><span style={{ color: wetColor(r.rain) }}>{r.rain != null ? uPrecip(r.rain) : dash}</span>{snowLine(r.snow)}</td>
      {showFl ? <td style={{ ...td, fontWeight: w, ...dim(!bold && isOut("fl", m)) }}>{r.fl != null ? fl(r.fl) : dash}</td> : null}
    </tr>;
  };
  // The MIDDLE row: each column's range after the trim, amber with "split" where the flag says the models split.
  const midCell = function (k: string, flagKey: string, f: (n: number) => string) {
    const x = mid[k];
    if (!x) return <td style={{ ...td, color: C.textMuted }}>{dash}</td>;
    const s = split.indexOf(flagKey) >= 0, a = f(x.range[0]), b = f(x.range[1]);
    const txt = span(a, b);
    return <td style={{ ...td, color: s ? C.amber : C.textSub, fontWeight: s ? 800 : 600 }}>{txt}{s ? <div style={{ fontSize: 10.5, marginTop: 1 }}>split</div> : null}</td>;
  };
  const anyOut = Object.keys(mid).some(function (k) { return mid[k].out.length > 0; });
  const hourTable = function (h: ForecastModelHours) {
    const cellTd = { fontSize: 11.5, color: C.text, padding: "5px 8px 5px 0", borderTop: "1px solid " + C.border, verticalAlign: "top" as const, whiteSpace: "nowrap" as const };
    return <div data-cm-scroll-x="" tabIndex={0} role="region" aria-label="Each forecast model by the hour" style={{ overflowX: "auto", overscrollBehavior: "contain", marginTop: 8, paddingBottom: 4 }}>
      <table style={{ borderCollapse: "collapse", minWidth: "100%" }}>
        <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{"Each forecast model in 3-hour steps, " + where}</caption>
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
                <div style={{ color: wetColor(c.rain) }}>{c.rain != null && c.rain >= 0.01 ? uPrecip(c.rain) : c.rain != null ? "dry" : dash}</div>
                {showFl && c.snow != null && c.snow >= 0.05 ? <div style={{ color: C.blue }}>{uSnowfall(c.snow) + " snow"}</div> : null}
              </td>;
            })}
          </tr>;
        })}</tbody>
      </table>
    </div>;
  };
  return <div style={BOX}>
    {head}
    {state === "loading" ? <LoadingRows C={C} label="Loading the other forecast models…"/>
      : state === "error" ? <div><div style={MUTED}>Couldn’t load the other forecast models, so this says nothing about whether they agree.</div><button onClick={onRetry} style={RETRY}>Try again</button></div>
      : !rows.length ? <div style={MUTED}>The other forecast models don’t reach this day, so there is nothing to compare it with.</div>
      : <div>
        {ens ? <Confidence e={ens} /> : null}
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
          <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{"Each forecast model’s day, " + where}</caption>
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
              {midCell("rain", "rain", uPrecip)}
              {showFl ? midCell("fl", "fl", fl) : null}
            </tr> : null}
          </tbody>
        </table>
        {hours && hours.slots.length && hours.rows.length ? <>
          <button onClick={function () { setByHour(!byHour); }} aria-expanded={byHour} style={{ marginTop: 8, minHeight: 44, width: "100%", background: C.surface, color: C.blue, border: "1px solid " + C.border, borderRadius: 8, padding: "7px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span>{byHour ? "Hide the models by hour" : "See each model by hour"}</span><Chevron open={byHour} size={14} color={C.blue} />
          </button>
          {byHour ? hourTable(hours) : null}
        </> : null}
        <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5, marginTop: 6 }}>
          {"Read " + where + ". Rain is the day’s total, snow melted in" + (showFl ? "; new snow is under it" : "") + ". When the models sit close together the forecast is more likely to hold; when they split, plan for the worse one." + (anyOut ? " The middle row leaves out the highest and lowest model in each column; those are dimmed." : "") + (noGust || noFl ? " A dash: that model does not publish " + (noGust && noFl ? "gusts or a freezing level" : noGust ? "gusts" : "a freezing level") + "." : "")}
        </div>
      </div>}
  </div>;
}
