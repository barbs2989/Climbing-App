#!/usr/bin/env node
// check:data-job — the shared data-job helper previews by default, saves an undo file before it writes, and
// says so when what is stored is not what was planned.
//
// Drives scripts/lib/data-job.mjs against a made-up database that records the order of every read and
// write, and can be told to misbehave: lose a write, fail a re-read, change a row half way. Offline.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runDataJob } from "./lib/data-job.mjs";
import { undoPath, saveNew, UNDO_DIR } from "./lib/undo-file.mjs";
import { pinErrors } from "./lib/pins.mjs";

let fail = 0, ran = 0;
const is = (label, ok, got) => { ran++; if (ok) console.log("  ok    " + label); else { fail++; console.log(`  FAIL  ${label}${got === undefined ? "" : " — got " + JSON.stringify(got)}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-data-job-"));
const undoFiles = () => fs.readdirSync(dir).sort();

const PINS = [{ type: "trailhead", name: "Cascade Pass", lat: 48.47, lng: -121.07 }, { type: "camp", name: "Kool-Aid Lake", lat: 48.42, lng: -121.05 }];
function fakeDb(over) {
  const rows = new Map([{ id: "a", name: "Alpha", season: null, waypoints: PINS }, { id: "b", name: "Beta", season: "Jun-Sep", waypoints: null }, { id: "c", name: "Gamma", season: "May", waypoints: null }].map((r) => [r.id, r]));
  const calls = []; let busy = 0;
  return { rows, calls, quick: () => true,
    async read(_t, cols, ids) { calls.push(`read ${ids.length}`); return ids.filter((i) => rows.has(i)).map((i) => Object.fromEntries(cols.map((c) => [c, rows.get(i)[c]]))); },
    async write(_t, id, set) {
      if (busy++) calls.push("OVERLAP");
      calls.push(`write ${id} undo:${undoFiles().length}`);
      await new Promise((r) => setTimeout(r, 2));
      Object.assign(rows.get(id), set); busy--;
    }, ...over };
}
const run = async (plan, db, apply = true) => {
  const code = process.exitCode, lines = [];
  process.exitCode = 0;
  const r = await runDataJob({ job: "Check Job", plan, db, apply, undoDir: dir, print: (l) => lines.push(l) });
  const exit = process.exitCode; process.exitCode = code;
  for (const f of undoFiles()) if (r.undoFile && f === path.basename(r.undoFile)) r.undo = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  for (const f of undoFiles()) fs.unlinkSync(path.join(dir, f));
  return { ...r, exit, out: lines.join("\n"), wrote: db.calls.filter((c) => c.startsWith("write")) };
};
const A = { id: "a", expect: { name: "Alpha" }, set: { season: "Jul-Sep" } }, B = { id: "b", expect: { name: "Beta" }, set: { season: "Jul" } };

let r = await run([A, B], fakeDb(), false);
is("without --apply it prints the change and writes nothing", !r.wrote.length && !r.undoFile && r.out.includes('a.season: null -> "Jul-Sep"') && r.out.includes("Nothing was written") && !r.exit, r);
let db = fakeDb();
r = await run([A, B], db);
is("with --apply it writes, one row at a time", r.written.join() === "a,b" && !db.calls.includes("OVERLAP") && !r.exit, db.calls);
is("the undo file is there before the first write", r.wrote.length === 2 && r.wrote.every((c) => c.endsWith("undo:1")), r.wrote);
is("...and holds every old value, blanks included", JSON.stringify(r.undo.rows.map((x) => x.before)) === '[{"season":null},{"season":"Jun-Sep"}]', r.undo);
is("it reads everything again at the end", db.calls.at(-1) === "read 2", db.calls);
r = await run([{ ...B, set: { season: "Jun-Sep" } }], fakeDb());
is("a value already right is not written again", !r.wrote.length && r.unchanged.join() === "b" && !r.undoFile, r);

for (const [label, plan] of [["a row whose name is not what the plan expects", [A, { ...B, expect: { name: "Betta" } }]], ["an id that does not exist", [A, { ...B, id: "zz" }]], ["a row planned twice", [A, A]], ["a row with no `expect`", [{ ...A, expect: undefined }]],
  ["a trip plan written as prose", [{ ...A, set: { itinerary: "Day 1: hike in." } }]], ["a pin dropped without saying so", [{ ...A, set: { waypoints: PINS.slice(1) } }]], ["an empty plan", []]]) {
  r = await run(plan, fakeDb());
  is(`${label} stops the whole job before any write`, !r.wrote.length && r.refused.length > 0 && r.exit === 1, r);
}
r = await run([{ ...A, set: { waypoints: PINS.slice(1) }, dropPins: ["Cascade Pass"] }], fakeDb());
is("a pin the plan says to drop is dropped", r.written.length === 1 && !r.exit, r);

r = await run([A, B], fakeDb({ async write() { /* a 200 that changed nothing */ } }));
is("a write that did not land fails the job", r.failed.length === 2 && r.exit === 1, r.failed);
db = fakeDb(); const realRead = db.read;
db.read = async (...a) => { if (db.calls.filter((c) => c.startsWith("write")).length === 2) throw new Error("503"); return realRead(...a); };
r = await run([A, B], db);
is("a re-read that fails is not reported as success", r.exit === 1 && /NOT verified/.test(r.out), r.out);
db = fakeDb(); const write = db.write;
db.write = async (...a) => { await write(...a); db.rows.get("b").season = "Aug"; };
r = await run([A, B], db);
is("a row a climber changed meanwhile is left alone and reported", r.written.join() === "a" && db.rows.get("b").season === "Aug" && r.exit === 1, r);

// ── pins ──
is("the same list passes", pinErrors(PINS, PINS).length === 0);
is("a renamed pin and a moved pin are still there", pinErrors(PINS, [{ ...PINS[0], name: "Cascade Pass Trailhead" }, { ...PINS[1], lat: 48.43 }]).length === 0);
is("a pin on the list twice is refused", pinErrors(PINS, [...PINS, PINS[0]]).length === 1);
is("...unless it already was", pinErrors([...PINS, PINS[0]], [...PINS, PINS[0]]).length === 0);
is("clearing the list is refused", pinErrors(PINS, null).length === 2);
is("a coordinate off the globe is refused", pinErrors([], [{ name: "x", lat: 148, lng: 0 }]).length === 1);
is("a drop that names no pin is refused", pinErrors(PINS, PINS, { drop: ["Sahale"] }).length === 1);

// ── the undo file ──
const f = undoPath("Some Job!", dir);
saveNew(f, { before: 1 });
let threw = false; try { saveNew(f, {}); } catch { threw = true; }
is("an undo file is never written over", threw && JSON.parse(fs.readFileSync(f, "utf8")).before === 1);
is("its name carries the job and the time", /some-job-\d{4}-\d\d-\d\dT[\d-]+Z$/.test(path.basename(f, ".json")), f);
is("it lives outside scripts/", !UNDO_DIR.startsWith("scripts"));
fs.rmSync(dir, { recursive: true, force: true });

if (fail) { console.error(`\ncheck:data-job FAILED — ${fail} of ${ran}.`); process.exit(1); }
console.log(`\ncheck:data-job: ok — ${ran} checks.`);
