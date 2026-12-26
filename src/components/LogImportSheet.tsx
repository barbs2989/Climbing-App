import { FONT_DISPLAY } from "../../lib/fonts.js";
import { useState } from "react";
import { C, catOf, tickTypesFor, shortDate, localYmd } from "../../ClimbMatchCore.jsx";
import { knotHead } from "../../lib/accents.js";
import { SOLID_LEDGE } from "../../lib/buttonStyles.js";
import { POP_CLOSE } from "../../lib/popupChrome.js";
import { findImportCandidates, importClimbLogs } from "../../lib/db";
import { parseCsv, guessColumns, exportKind, dateOrder, readDate, tickOrDefault, starsFor, pitchesFor, placeParts, judge } from "../../lib/logImport.js";
import Chevron from "./Chevron.tsx";

/* IMPORT A LOGBOOK (theCrag audit, owner-approved 2026-12-02). A climber's ticks from Mountain
   Project, theCrag or 8a.nu, as that site's CSV export, become climb logs here. Four steps: pick the
   file (and correct a column guess), find each climb in the catalog, review, add. The rules — which
   column is which, dates, style words, when a name counts as found — are lib/logImport.js; the
   reads and the write are findImportCandidates / importClimbLogs in lib/db-logs.js.
   What it never does: guess between two climbs of one name (the climber picks), read a failed
   lookup as "not in our catalog" (it says it could not check), or add a climb already in the
   logbook on the same day. The count it reports is the rows the database handed back. */

/** A catalog route a tick's name could be, as findImportCandidates returns it. */
interface ImportCand { id: string; name: string; grade?: string | null; discipline?: string | null; rockGrade?: string | null; alpineGrade?: string | null; _dbArea: { id: string; name: string; areaType?: string | null } | null; chain: string[]; state: string }
/** One row of the file, once read. */
interface ImportItem {
  i: number; name: string; placeText: string; date: string | null; style: string; leadStyle: string; notes: string; stars: number | null; pitches: number | null;
  status: "matched" | "choose" | "none" | "error" | "dupe" | "baddate" | "future"; route: ImportCand | null; options: ImportCand[]; include: boolean;
}
/** A log already in the logbook, for spotting a repeat. */
interface ImportExistingLog { routeId?: string | number | null; date?: string | null }
export interface LogImportSheetProps {
  uid: string | null;
  logs: ReadonlyArray<ImportExistingLog>;
  /** False while the logbook is still being read (first load, or the refresh after an import): the repeat check has nothing true to compare against yet, so finding climbs waits. */
  logsReady: boolean;
  onClose: () => void;
  /** Called with how many logs were written, after the database confirmed them. */
  onImported: (n: number) => void;
  showToast: (msg: string, ms?: number) => void;
}

const COLS: ReadonlyArray<[string, string]> = [["route", "Climb name"], ["date", "Date"], ["place", "Where"], ["place2", "Where, more detail"], ["style", "Style"], ["leadStyle", "Lead style"], ["notes", "Notes"]];
const placeLine = (c: ImportCand) => [...c.chain, c.state].filter(Boolean).join(" › ");
// The climber's own calendar day: UTC is already tomorrow for an American evening and still
// yesterday for an Asian morning, which would turn a climb done today into "dated in the future".
const today = () => localYmd();
const logKey = (routeId: unknown, date: unknown) => String(routeId) + "|" + String(date || "");

export default function LogImportSheet({ uid, logs, logsReady, onClose, onImported, showToast }: LogImportSheetProps) {
  const [step, setStep] = useState<"pick" | "matching" | "review" | "saving" | "done">("pick");
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][]>([]);
  const [cols, setCols] = useState<Record<string, number>>({});
  const [dayFirst, setDayFirst] = useState(false);
  const [readErr, setReadErr] = useState("");
  const [items, setItems] = useState<ImportItem[]>([]);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [privateAll, setPrivateAll] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ ready: false, none: false, skipped: false });
  const [result, setResult] = useState<{ written: number; failed: number; unsure: boolean } | null>(null);
  /* A LONG IMPORT DOES NOT BURY THE ADD BUTTON (long-list audit, 2026-12-25): a several-year export could put hundreds of "Which climb?" pickers, or a thousand Found rows, above it. Each group draws its first rows and a button brings the next lot. */
  const [upTo, setUpTo] = useState<Record<string, number>>({});
  const some = (key: string, rows: ImportItem[], first: number) => { const n = upTo[key] || first; return { rows: rows.slice(0, n), more: rows.length > n ? <button type="button" onClick={() => setUpTo((u) => ({ ...u, [key]: n + 25 }))} style={{ display: "block", width: "100%", minHeight: 44, margin: "4px 0 8px", borderRadius: 8, border: "1px solid " + C.border, background: "transparent", color: C.text, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>{"Show " + Math.min(25, rows.length - n) + " more of " + (rows.length - n)}</button> : null }; };
  const header = table[0] || [];
  const body = table.slice(1);
  // Which way round the dates are, from the column CHOSEN NOW. It was worked out once, from the
  // guessed column, so a climber who pointed Date at another column kept the old column's answer:
  // no question asked, and a day-first file read month-first. `dayFirst` is only the climber's
  // answer for a column that cannot say.
  const order = dateOrder(body.map((r) => (cols.date >= 0 ? r[cols.date] : "")));
  const orderKnown = order !== "unknown";
  const dayFirstNow = order === "dmy" ? true : order === "mdy" ? false : dayFirst;

  const readFile = async (f: File | null | undefined) => {
    if (!f) return;
    setReadErr("");
    // The file before this one leaves the screen first: when this one cannot be read or is empty,
    // its error used to sit over the EARLIER file's rows, and Find imported the file being replaced.
    setFileName(""); setTable([]); setCols({}); setDayFirst(false);
    let text = "";
    try { text = await f.text(); } catch { setReadErr("That file couldn’t be read. Try saving it again as a CSV."); return; }
    const rows = parseCsv(text);
    if (rows.length < 2) { setReadErr("That file has no climbs in it. Is it the CSV export of your ticks?"); return; }
    setFileName(f.name); setTable(rows); setCols(guessColumns(rows[0]));
  };

  const cell = (r: string[], k: string) => (cols[k] >= 0 ? String(r[cols[k]] || "").trim() : "");

  const have = new Set(logs.map((l) => logKey(l.routeId, l.date)));
  const findClimbs = async () => {
    const kind = exportKind(header);
    const base: ImportItem[] = body.map((r, i) => {
      const date = readDate(cell(r, "date"), dayFirstNow);
      const placeText = [cell(r, "place"), cell(r, "place2")].filter(Boolean).join(" › ");
      return { i, name: cell(r, "route"), placeText, date, style: cell(r, "style"), leadStyle: cell(r, "leadStyle"), notes: cell(r, "notes"), stars: starsFor(kind, cell(r, "stars")), pitches: pitchesFor(cell(r, "pitches")), status: (!date ? "baddate" : date > today() ? "future" : "none") as ImportItem["status"], route: null, options: [], include: false };
    }).filter((it) => it.name);
    // One lookup per distinct NAME: a climb ticked ten times is one question.
    const names = [...new Set(base.filter((it) => it.status === "none").map((it) => it.name))];
    const byName = new Map<string, ImportCand[] | null>();
    setStep("matching"); setProgress([0, names.length]);
    let done = 0, next = 0;
    const worker = async () => {
      while (next < names.length) {
        const n = names[next++];
        try { byName.set(n, (await findImportCandidates(n)) as ImportCand[]); } catch { byName.set(n, null); }
        done++; setProgress([done, names.length]);
      }
    };
    await Promise.all([0, 1, 2, 3, 4].map(worker));
    const seen = new Set<string>();
    const out = base.map((it) => {
      if (it.status !== "none") return it;
      const cands = byName.get(it.name);
      if (cands == null) return { ...it, status: "error" as const };
      const v = judge(it.name, placeParts(cell(body[it.i], "place"), cell(body[it.i], "place2")), cands);
      if (v.status === "matched" && v.route) {
        const key = logKey(v.route.id, it.date);
        if (have.has(key) || seen.has(key)) return { ...it, status: "dupe" as const, route: v.route };
        seen.add(key);
        return { ...it, status: "matched" as const, route: v.route as ImportCand, options: v.options as ImportCand[], include: true };
      }
      return { ...it, status: v.status as ImportItem["status"], options: v.options as ImportCand[] };
    });
    setItems(out); setStep("review");
  };

  // A climb PICKED here gets the same repeat check an automatic match had, but it STAYS in the
  // chooser: one already in the logbook on that day, or already queued from this file, is said so
  // under the picker (clashOf) and left out of the count (chosen). It used to move to Skipped as
  // "Already in your logbook", which was untrue for a clash inside the file and could not be undone.
  const choose = (i: number, id: string) => setItems((xs) => xs.map((x) => {
    if (x.i !== i) return x;
    const r = x.options.find((o) => o.id === id) || null;
    return { ...x, route: r, include: !!r };
  }));
  const clashOf = (x: ImportItem) => {
    if (!x.route) return "";
    const key = logKey(x.route.id, x.date);
    if (have.has(key)) return "Already in your logbook on this day, so it won’t be added again.";
    if (items.some((y) => y.i < x.i && y.include && y.route && logKey(y.route.id, y.date) === key)) return "Another row of this file is already adding this climb on this day, so it is added once.";
    return "";
  };
  const toggle = (i: number) => setItems((xs) => xs.map((x) => (x.i === i ? { ...x, include: !x.include } : x)));

  // One log per climb per day, whatever order the boxes were ticked and picked in.
  const chosen = items.filter((x) => x.include && x.route).filter((x, k, xs) => !have.has(logKey(x.route && x.route.id, x.date)) && xs.findIndex((y) => logKey(y.route && y.route.id, y.date) === logKey(x.route && x.route.id, x.date)) === k);
  const save = async () => {
    if (!uid || !chosen.length) return;
    setStep("saving"); setProgress([0, chosen.length]);
    const rows = chosen.map((x) => {
      const r = x.route as ImportCand;
      return {
        route_id: r.id, discipline: catOf(r), date_climbed: x.date, /* never blank: a log with no tick word and no stars is read as a conditions report */ tick_type: tickOrDefault(x.style, x.leadStyle, tickTypesFor(r)),
        stars: x.stars, notes: x.notes ? x.notes.slice(0, 4000) : null, pitches_climbed: x.pitches,
        // Left out, 0272's insert trigger fills the climber's own default; "Just me" overrides it.
        ...(privateAll ? { trip_report_visibility: "private" } : {}),
      };
    });
    let res: { written: unknown[]; failed: unknown[] } = { written: [], failed: rows };
    // importClimbLogs reports a failure per chunk and does not throw; if it ever does, what was
    // written is UNKNOWN, which is said as such and still refreshes the logbook.
    let unsure = false;
    try { res = await importClimbLogs(uid, rows, (a: number, b: number) => setProgress([a, b])); } catch { unsure = true; }
    setResult({ written: res.written.length, failed: res.failed.length, unsure });
    setStep("done");
    // Refresh the logbook whenever a row MAY have landed, not only when the count says so: the
    // repeat check of the next run reads it.
    if (res.written.length || res.failed.length || unsure) onImported(res.written.length);
    if (unsure) showToast("We couldn’t confirm what was saved. Check your logbook before trying again.", 5000);
    else if (res.written.length) { showToast("Added " + res.written.length + " climb" + (res.written.length === 1 ? "" : "s") + " to your logbook.", 4000); }
    else showToast("Nothing was added — the climbs couldn’t be saved. Please try again.", 4000);
  };

  const count = (s: ImportItem["status"] | ImportItem["status"][]) => items.filter((x) => (Array.isArray(s) ? s.includes(x.status) : x.status === s)).length;
  const btn = (on: boolean) => ({ width: "100%", padding: 12, minHeight: 44, background: on ? C.actionSolid : C.surface, boxShadow: on ? SOLID_LEDGE(C) : "none", color: on ? C.onSolid : C.textMuted, border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: on ? "pointer" : "default" } as const);
  const field = { width: "100%", boxSizing: "border-box" as const, background: C.card, border: "1px solid " + C.field, borderRadius: 8, padding: "8px 12px", color: C.text, fontSize: 14, fontFamily: "inherit" };
  const sectionHead = (key: string, label: string, n: number) => <button type="button" aria-expanded={!!open[key]} onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))} style={{ width: "100%", minHeight: 44, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 2px", background: "transparent", border: "none", borderTop: "1px solid " + C.border, color: C.text, fontSize: 14, fontWeight: 700, cursor: "pointer", textAlign: "left" }}><span>{label} · {n}</span><Chevron open={!!open[key]} size={16} color={C.textMuted}/></button>;
  const rowLine = (x: ImportItem) => <div style={{ minWidth: 0 }}><div style={{ color: C.text, fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{x.route ? x.route.name : x.name}{x.route && x.route.grade ? <span style={{ color: C.textSub, fontWeight: 500 }}> · {x.route.grade}</span> : null}</div><div style={{ color: C.textSub, fontSize: 12, overflowWrap: "anywhere" }}>{x.route ? placeLine(x.route) : x.placeText}{x.date ? " · " + shortDate(x.date) : ""}</div></div>;

  return <div role="dialog" aria-label="Import climbs" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 1400, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box" }}><div style={{ background: C.surface, width: "100%", maxWidth: 520, borderRadius: 12, border: "1px solid " + C.borderHi, boxShadow: "0 20px 60px rgba(0,0,0,0.65)", padding: 16, maxHeight: "88vh", overflowY: "auto", overscrollBehavior: "contain", boxSizing: "border-box" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}><div style={{fontFamily:FONT_DISPLAY,letterSpacing:0.7,textTransform:"uppercase", color: C.text, fontSize:20, fontWeight:600, ...knotHead(C.brand) }}>Import climbs</div><button aria-label="Close import climbs" onClick={onClose} disabled={step === "saving"} style={POP_CLOSE}>✕</button></div>

    {step === "pick" ? <>
      <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.6, marginBottom: 12 }}>Bring your ticks from another app as a CSV file. On Mountain Project, open your profile, then Ticks, then Export CSV. theCrag and 8a.nu export their logbooks as CSV too. Each climb is matched to the same climb here by its name and where it is; nothing is added until you review the list.</div>
      <label style={{ ...btn(true), display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{fileName ? "Choose a different file" : "Choose a CSV file"}<input type="file" accept=".csv,text/csv" onChange={(e) => { void readFile(e.target.files && e.target.files[0]); e.target.value = ""; }} style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}/></label>
      {readErr ? <div role="alert" style={{ color: C.red, fontSize: 13, marginTop: 12 }}>{readErr}</div> : null}
      {fileName && table.length > 1 ? <div style={{ marginTop: 16 }}>
        <div style={{ color: C.text, fontSize: 14, fontWeight: 700, marginBottom: 2 }}>{fileName}</div>
        <div style={{ color: C.textSub, fontSize: 13, marginBottom: 12 }}>{body.length} row{body.length === 1 ? "" : "s"}. Check which column holds each detail.</div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.4fr)", gap: "8px 12px", alignItems: "center" }}>{COLS.map(([k, label]) => [<label key={k + "l"} htmlFor={"imp-col-" + k} style={{ color: C.textSub, fontSize: 13 }}>{label}</label>, <select key={k} id={"imp-col-" + k} aria-label={label} value={cols[k] ?? -1} onChange={(e) => setCols((c) => ({ ...c, [k]: Number(e.target.value) }))} style={field}><option value={-1}>None</option>{header.map((h, j) => <option key={j} value={j}>{h || "Column " + (j + 1)}</option>)}</select>])}</div>
        {!orderKnown ? <div style={{ marginTop: 12 }}><label htmlFor="imp-dates" style={{ color: C.textSub, fontSize: 13, display: "block", marginBottom: 4 }}>The dates could be either way round. How are they written?</label><select id="imp-dates" value={dayFirst ? "dmy" : "mdy"} onChange={(e) => setDayFirst(e.target.value === "dmy")} style={field}><option value="mdy">Month first (07/14/2025)</option><option value="dmy">Day first (14/07/2025)</option></select></div> : null}
        <div style={{ marginTop: 16 }}><button type="button" disabled={cols.route < 0 || cols.date < 0 || !logsReady} onClick={() => { void findClimbs(); }} style={btn(cols.route >= 0 && cols.date >= 0 && logsReady)}>{cols.route < 0 || cols.date < 0 ? "Pick the climb name and date columns" : !logsReady ? "Loading your logbook…" : "Find these climbs"}</button></div>
      </div> : null}
    </> : null}

    {step === "matching" || step === "saving" ? <div role="status" style={{ padding: "16px 0" }}>
      <div style={{ color: C.text, fontSize: 14, fontWeight: 700, marginBottom: 8 }}>{step === "matching" ? "Finding your climbs…" : "Adding to your logbook…"}</div>
      <div style={{ height: 8, borderRadius: 4, background: C.card, overflow: "hidden" }}><div style={{ width: (progress[1] ? Math.round(100 * progress[0] / progress[1]) : 0) + "%", height: "100%", background: C.blue }}/></div>
      <div style={{ color: C.textSub, fontSize: 13, marginTop: 8 }}>{progress[0]} of {progress[1]}</div>
    </div> : null}

    {step === "review" ? <>
      <div style={{ fontSize: 13, color: C.textSub, lineHeight: 1.6, marginBottom: 12 }}>{chosen.length} ready to add{count("choose") ? " · " + count("choose") + " to choose" : ""}{count("none") ? " · " + count("none") + " not in our catalog" : ""}{count("error") ? " · " + count("error") + " couldn’t be checked" : ""}{count(["dupe", "baddate", "future"]) ? " · " + count(["dupe", "baddate", "future"]) + " skipped" : ""}</div>
      {count("error") ? <div role="alert" style={{ color: C.amber, fontSize: 13, marginBottom: 12 }}>{count("error")} climb{count("error") === 1 ? "" : "s"} couldn’t be looked up just now — that is a connection problem, not a missing climb. Import the rest, then run the same file again later; climbs already added are skipped.</div> : null}
      {count("choose") ? <div style={{ marginBottom: 8 }}><div style={{ color: C.text, fontSize: 14, fontWeight: 700, margin: "4px 0 8px" }}>Which climb did you mean?</div>{(() => { const g = some("choose", items.filter((x) => x.status === "choose"), 10); return <>{g.rows.map((x) => <div key={x.i} style={{ padding: "8px 0", borderTop: "1px solid " + C.border }}><div style={{ color: C.text, fontSize: 14, fontWeight: 600 }}>{x.name}{x.date ? <span style={{ color: C.textSub, fontWeight: 500 }}> · {shortDate(x.date)}</span> : null}</div>{x.placeText ? <div style={{ color: C.textSub, fontSize: 12, marginBottom: 4, overflowWrap: "anywhere" }}>{x.placeText}</div> : null}<select aria-label={"Which " + x.name} value={x.route ? x.route.id : ""} onChange={(e) => choose(x.i, e.target.value)} style={field}><option value="">Don’t add this one</option>{x.options.map((o) => <option key={o.id} value={o.id}>{o.name}{o.grade ? " · " + o.grade : ""} · {placeLine(o)}</option>)}</select>{clashOf(x) ? <div role="status" style={{ color: C.textSub, fontSize: 12, marginTop: 4 }}>{clashOf(x)}</div> : null}</div>)}{g.more}</>; })()}</div> : null}
      {count("matched") ? <>{sectionHead("ready", "Found", count("matched"))}{open.ready ? (() => { const g = some("ready", items.filter((x) => x.status === "matched"), 25); return <>{g.rows.map((x) => <label key={x.i} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "8px 0", cursor: "pointer" }}><input type="checkbox" checked={x.include} onChange={() => toggle(x.i)} style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }}/>{rowLine(x)}</label>)}{g.more}</>; })() : null}</> : null}
      {count(["none", "error"]) ? <>{sectionHead("none", "Not added", count(["none", "error"]))}{open.none ? (() => { const g = some("none", items.filter((x) => x.status === "none" || x.status === "error"), 25); return <>{g.rows.map((x) => <div key={x.i} style={{ padding: "8px 0" }}>{rowLine(x)}<div style={{ color: C.textMuted, fontSize: 12 }}>{x.status === "error" ? "Couldn’t be checked" : "No climb by this name here. Log it by hand if it is under another name"}</div></div>)}{g.more}</>; })() : null}</> : null}
      {count(["dupe", "baddate", "future"]) ? <>{sectionHead("skipped", "Skipped", count(["dupe", "baddate", "future"]))}{open.skipped ? (() => { const g = some("skipped", items.filter((x) => x.status === "dupe" || x.status === "baddate" || x.status === "future"), 25); return <>{g.rows.map((x) => <div key={x.i} style={{ padding: "8px 0" }}>{rowLine(x)}<div style={{ color: C.textMuted, fontSize: 12 }}>{x.status === "dupe" ? "Already in your logbook on this day" : x.status === "future" ? "Dated in the future" : "The date couldn’t be read"}</div></div>)}{g.more}</>; })() : null}</> : null}
      <div style={{ borderTop: "1px solid " + C.border, marginTop: 8, paddingTop: 12 }}><label htmlFor="imp-vis" style={{ color: C.textSub, fontSize: 13, display: "block", marginBottom: 4 }}>Who can see these climbs</label><select id="imp-vis" value={privateAll ? "private" : "usual"} onChange={(e) => setPrivateAll(e.target.value === "private")} style={field}><option value="usual">Your usual setting for trip reports</option><option value="private">Just me</option></select></div>
      <div style={{ marginTop: 16 }}><button type="button" disabled={!chosen.length} onClick={() => { void save(); }} style={btn(chosen.length > 0)}>{chosen.length ? "Add " + chosen.length + " climb" + (chosen.length === 1 ? "" : "s") : "Nothing to add"}</button></div>
    </> : null}

    {step === "done" && result ? <div style={{ padding: "8px 0" }}>
      <div style={{ color: C.text, fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{result.unsure ? "We couldn’t confirm what was saved." : result.written ? "Added " + result.written + " climb" + (result.written === 1 ? "" : "s") + "." : "Nothing was added."}</div>
      {result.unsure ? <div role="alert" style={{ color: C.amber, fontSize: 13, marginBottom: 12 }}>The connection dropped while saving. Check your logbook, then run the same file again; climbs already added are skipped.</div> : null}
      {result.failed ? <div style={{ color: C.amber, fontSize: 13, marginBottom: 12 }}>{result.failed} couldn’t be saved. Run the same file again later; the climbs already added are skipped.</div> : null}
      <button type="button" onClick={onClose} style={btn(true)}>Done</button>
    </div> : null}
  </div></div>;
}
