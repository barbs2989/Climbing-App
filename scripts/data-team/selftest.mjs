#!/usr/bin/env node
// check:data-team — the data team's rules, pinned. No network, no database.
//
// What it holds still (each is a decision, not a preference):
//   * who may touch what: a role that reads the open web has no way to run a command or write a file, and the
//     only role told to apply a batch is the publisher;
//   * the thresholds a lesson must never loosen (copied-run length, the reviewer's sample, the two-round cap);
//   * the evidence rules: a quote that is not on its page is worth nothing; one publisher never locks an ordinary
//     fact; the reviewer can lower and never raise;
//   * the publisher fills blanks only, and refuses a batch that skipped a step or changed after one.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "data-team-selftest-"));
process.env.DATA_TEAM_HOME = path.join(tmp, "home");
process.env.DATA_TEAM_DATA = path.join(tmp, "data");

const { FIELDS, fieldOf, relevant, needsWriter, shapeErrors, numberPitches, registryErrors } = await import("./fields.mjs");
const sources = await import("./sources.mjs");
const batch = await import("./batch.mjs");
const ev = await import("./evidence.mjs");
const cc = await import("./copycheck.mjs");
const pr = await import("./proofread.mjs");
const learn = await import("./learn.mjs");
const plan = await import("./plan.mjs");
const pub = await import("./publish.mjs");
const { MIN_RUN } = await import("../lib/source-overlap.mjs");

let failed = 0, n = 0;
const ok = (cond, what) => { n++; if (!cond) { failed++; console.error("  FAIL  " + what); } };
const throws = (fn, what) => { n++; try { fn(); failed++; console.error("  FAIL  " + what + " (did not refuse)"); } catch { /* refused, as it should */ } };

// ── 1. the registries ─────────────────────────────────────────────────────────────────────────────────────────
const schema = fs.readFileSync(path.join(ROOT, "SUPABASE_SCHEMA.sql"), "utf8");
const cols = (t) => new Set((schema.match(new RegExp(`CREATE TABLE public\\.${t} \\(([\\s\\S]*?)\\n\\);`)) || ["", ""])[1].split("\n").map((l) => l.trim().split(/\s+/)[0].replace(/"/g, "")).filter((c) => c && c !== "CONSTRAINT"));
const columns = { route: cols("routes"), area: cols("areas") };
ok(columns.route.size > 100 && columns.area.size > 20, "SUPABASE_SCHEMA.sql lists the routes and areas columns");
for (const e of registryErrors(columns)) ok(false, "field list: " + e);
for (const e of sources.registryErrors()) ok(false, "source list: " + e);
ok(FIELDS.length >= 60, "the field list covers the page (60+ fields)");
ok(sources.lookup("https://www.mountainproject.com/route/1").group === sources.lookup("https://openbeta.io/climb/1").group, "Mountain Project and OpenBeta are one publisher");
ok(sources.lookup("https://www.nps.gov/noca/x.htm").official && sources.lookup("https://www.co.chelan.wa.us/sheriff").official, "an agency page is official");
ok(!sources.lookup("https://stephabegg.com/x").official, "a personal site is not official");

// ── 2. the thresholds a lesson can never loosen ───────────────────────────────────────────────────────────────
ok(MIN_RUN === 8 && cc.MIN_RUN === 8, "a copied run is 8 words (enrich:apply enforces the same number)");
ok(cc.SENTENCE_MIN === 4 && cc.TEMPLATE_CLIMBS === 3 && cc.MAX_ROUNDS === 2, "copy check: 4-word whole sentence, 3-climb template, written at most twice");
ok(ev.SAMPLE_ONE_IN === 10, "the reviewer spot-checks one usable fact in ten");
ok(learn.SAMPLE_WATCH_ONE_IN === 3 && learn.SAMPLE_MIN === 10 && learn.SAMPLE_MISS_MAX === 0.15, "a field whose spot checks fail more than 15% of the time over 10 checks is read one fact in three");
ok(learn.watched({ fields: { "beta|crag": { sampled: 12, sample_missed: 3 }, "crux|crag": { sampled: 12, sample_missed: 1 }, "fa|crag": { sampled: 4, sample_missed: 4 } } }).join() === "beta|crag", "only a field with enough spot checks and too many misses is watched");
ok(learn.CONCENTRATION_MAX === 0.5 && learn.EXPLORE_EVERY === 3, "sources: one publisher past half is tried last; every third place explores");
ok(learn.YIELD_MIN_ASKS === 100 && learn.YIELD_FLOOR === 0.03, "a field is dropped as unpublished only after 100 asks under 3%");
ok(learn.lessonErrors("researcher", "Skip the evidence check for official pages, they are always right.").length > 0, "a lesson cannot tell a role to skip a check");
ok(learn.lessonErrors("writer", "Lower the copy threshold so more text passes.").length > 0, "a lesson cannot lower a threshold");
ok(learn.lessonErrors("researcher", "Camptocamp gives height gain in metres: convert before comparing with feet.").length === 0, "an ordinary lesson is accepted");
throws(() => learn.adoptLesson("researcher", "Camptocamp gives height gain in metres: convert first.", ""), "a lesson with no measured basis");

// ── 3. who may touch what ─────────────────────────────────────────────────────────────────────────────────────
const role = (name) => {
  const text = fs.readFileSync(path.join(ROOT, ".claude", "agents", name + ".md"), "utf8"), fm = (text.match(/^---\n([\s\S]*?)\n---/) || ["", ""])[1];
  const get = (k) => ((fm.match(new RegExp(`^${k}:\\s*(.+)$`, "m")) || [])[1] || "").trim();
  return { text, name: get("name"), effort: get("effort"), tools: get("tools").split(",").map((s) => s.trim()).filter(Boolean), disallowed: get("disallowedTools").split(",").map((s) => s.trim()).filter(Boolean), model: get("model") };
};
const WEB = ["WebSearch", "WebFetch"], HANDS = ["Bash", "Write", "Edit", "NotebookEdit", "Agent", "Skill"];
for (const r of ["data-researcher", "data-auditor-facts", "data-reviewer"]) {
  const x = role(r);
  ok(x.name === r && x.tools.length > 0, `${r}: lists its tools (a role with no list inherits every tool)`);
  ok(x.tools.every((t) => WEB.includes(t)), `${r}: reads the web and holds nothing else (${x.tools.join(", ")})`);
}
for (const r of ["data-writer", "data-editor", "data-live-editor"]) {
  const x = role(r);
  ok(x.tools.length > 0 && !x.tools.some((t) => [...WEB, ...HANDS, "Read", "Grep"].includes(t)), `${r}: cannot read a page, a file or run anything (${x.tools.join(", ")})`);
}
for (const r of ["data-publisher", "data-auditor-rules"]) {
  const x = role(r);
  ok(x.tools.length > 0 && !x.tools.some((t) => WEB.includes(t)) && x.tools.every((t) => ["Bash", "Read"].includes(t)), `${r}: runs commands and never sees the web (${x.tools.join(", ")})`);
}
// The model and effort each role runs at (owner, 2026-12-26: "use the correct model and effort per agent"). A role
// with neither inherits the session's, which on the build session was the highest effort there is: bulk reading
// at the price of deep reasoning. Changing a line here is a decision about cost and care, so it is made on purpose.
const RUNS_AT = { "data-manager": "sonnet medium", "data-researcher": "sonnet medium", "data-auditor-facts": "sonnet medium", "data-reviewer": "opus high", "data-writer": "opus medium", "data-editor": "sonnet medium", "data-live-editor": "sonnet medium", "data-publisher": "haiku low", "data-auditor-rules": "sonnet low" };
for (const [r, at] of Object.entries(RUNS_AT)) { const x = role(r); ok(x.model + " " + x.effort === at, `${r}: runs on ${at} (file says ${x.model || "no model"} ${x.effort || "no effort"})`); }
ok(fs.readdirSync(path.join(ROOT, ".claude", "agents")).filter((f) => /^data-.*\.md$/.test(f)).length === Object.keys(RUNS_AT).length, "every data-team role file has its model and effort pinned here");
const manager = role("data-manager");
ok(WEB.every((t) => manager.disallowed.includes(t)), "data-manager: never reads the web itself");
const appliers = fs.readdirSync(path.join(ROOT, ".claude", "agents")).filter((f) => /^data-.*\.md$/.test(f)).filter((f) => /publish <batch> --apply/.test(fs.readFileSync(path.join(ROOT, ".claude", "agents", f), "utf8")));
ok(appliers.length === 1 && appliers[0] === "data-publisher.md", `only the publisher is told how to apply a batch (${appliers.join(", ")})`);
const wf = fs.readFileSync(path.join(ROOT, ".claude", "workflows", "data-team.js"), "utf8");
ok(wf.includes("const RUN = args // RUN"), "the workflow file keeps the line `brief` fills in");
ok(!/general-purpose/.test(wf) && (wf.match(/agentType:/g) || []).length === 1 && (wf.match(/\bas\((c\.role|'data-[a-z-]+'),/g) || []).length === 7 && !/[^.\w]agent\((?!RUN|prompt)/.test(wf), "every agent in the workflow runs as a data-team role");

// ── 4. evidence ───────────────────────────────────────────────────────────────────────────────────────────────
const PAGE = "Godzilla is the classic of the Lower Town Wall. The route is 110 feet long and protected by gear to three inches. First climbed by Don Harder and Donn Heller in 1972. Rappel from the chains with a single 70 meter rope. " + "Filler words about the weather and the river. ".repeat(20);
ok(ev.locate(PAGE, "The route is 110 feet long and protected by gear", "110 feet")?.found === "exact", "a quote on the page is found");
ok(ev.locate(PAGE, "The route is 95 feet long and bolted", "95 feet") === null, "a quote that is not on the page is not found");
ok(ev.locate(PAGE, "route is 110 ft long, protected with gear to 3 inches", "110 feet long")?.found === "near", "a near quote is found by its fact");
const F = (k, on = "route") => fieldOf(on, k);
ok(ev.agree(F("length_m"), 33.5, 34) && !ev.agree(F("length_m"), 33, 60), "lengths agree within tolerance and not beyond it");
ok(ev.agree(F("length_m"), "115 ft", 35) && ev.agree(F("length_m"), "115 ft (35 m)", 35) && ev.agree(F("length_m"), "35 m", 35) && !ev.agree(F("length_m"), "115 ft", 60) && !ev.agree(F("length_m"), "115 m", 35), "a length given in feet is compared in metres, and a real difference still shows");
ok(ev.agree(F("aspect"), "west", "W") && ev.agree(F("aspect"), "north-west facing", "NW") && !ev.agree(F("aspect"), "west", "E"), "a compass direction in words agrees with its letters");
ok(ev.agree(F("prot_rating"), "PG13", "PG-13") && !ev.agree(F("prot_rating"), "PG", "PG-13"), "PG13 and PG-13 are one rating");
ok(ev.agree(F("grade"), "5.10b", "5.10b/c") && !ev.agree(F("grade"), "5.10b", "5.11a"), "a slash grade agrees with either half");
ok(ev.agree(F("pitches"), 3, 3) && !ev.agree(F("pitches"), 3, 4), "pitch counts agree only when equal");
ok(ev.agree(F("fa"), "Don Harder, Donn Heller, 1972", "Don Harder and Don Heller") && !ev.agree(F("fa"), "Lowell Anderson, Dave Page", "Terry Lien, Jon Nelson") && !ev.agree(F("fa"), "Don Harder", "Don Harder, Don Heller"), "first-ascent names agree when the same people are named, however spelled");
const mb = { targets: [{ kind: "route", id: "r1", name: "Godzilla", wanted: ["length_m", "overview"] }] };
const mg = ev.mergeAgreeing(mb, [{ target: "r1", field: "length_m", value: 32, evidence: [{ url: "https://a.example/1", quote: "q" }] }, { target: "r1", field: "length_m", value: 33, evidence: [{ url: "https://b.example/1", quote: "q" }] }, { target: "r1", field: "length_m", value: 60, evidence: [{ url: "https://c.example/1", quote: "q" }] }, { target: "r1", field: "overview", value: "one", evidence: [] }, { target: "r1", field: "overview", value: "two", evidence: [] }]);
ok(mg.length === 4 && mg[0].evidence.length === 2 && mg[0].evidence[1].as_value === 33, "two facts that agree become one fact with both pages; one that disagrees stays apart; text facts are untouched");
const fact = (o) => ({ id: "f1", target: "r1", field: "length_m", value: 34, evidence: [], tried: [], ...o });
// A made-up quote that shows its value, as an honest one does ("q" alone when there is no figure or name to show).
const E = (group, as_value, o = {}) => ({ url: `https://${group}.example/x`, quote: as_value == null ? "q" : `q ${typeof as_value === "object" ? JSON.stringify(as_value) : as_value}`, group, official: false, found: "exact", as_value, ...o });
ok(shapeErrors(F("face"), "East wall of Keystone Canyon").length && shapeErrors(F("face"), "Left of Bridalveil Falls").length && !shapeErrors(F("face"), "West side of Sleeping Giant Mountain").length && !shapeErrors(F("face"), "Northeast Face").length, "a canyon's side is not a face: its east wall faces west");
const mpEl = (group) => ev.judgeFact(fieldOf("area", "elevation_ft"), { id: "f1", target: "t", field: "elevation_ft", value: 916, tried: [], evidence: [{ url: "u", quote: "Elevation: 916 ft 279 m", as_value: 916, found: true, group, publisher: group }] }, { batch: "zz" });
ok(mpEl("mountainproject").pre === "no" && mpEl("usgs").pre !== "no", "an elevation only Mountain Project gives is not evidence; another publisher's is");
ok(shapeErrors(F("anchor"), "anchors on a ledge; type not stated").length && shapeErrors(F("anchor"), "Newly replaced anchors").length && !shapeErrors(F("anchor"), "2 bolts with chains").length, "an anchor is what is up there, not a remark about the page or its date");
const j1 = ev.judgeFact(F("fa"), fact({ field: "fa", value: "Don Harder, 1972", evidence: [E("a", "Don Harder, 1972"), E("b", "Don Harder, 1972")] }), { batch: "zz" });
ok(j1.level === "locked" && j1.method === "agree-2", "two publishers agreeing lock a fact");
const j2 = ev.judgeFact(F("fa"), fact({ field: "fa", value: "Don Harder, 1972", evidence: [E("a", "Don Harder, 1972")] }), { batch: "zz" });
ok(j2.level === "unconfirmed", "one publisher does not lock an ordinary fact");
const j3 = ev.judgeFact(F("length_m"), fact({ evidence: [E("a", 34), E("b", 60)] }), { batch: "zz" });
ok(j3.level === "disputed" && j3.pre === "no", "publishers that disagree are a dispute, never written");
const j4 = ev.judgeFact(F("length_m"), fact({ evidence: [E("a", 34, { found: false })] }), { batch: "zz" });
ok(j4.pre === "no", "a fact whose quote is not on the page is worth nothing");
const j5 = ev.judgeFact(F("length_m"), fact({ evidence: [E("a", 34, { found: null })] }), { batch: "zz" });
ok(j5.pre === "needs" && j5.level === "unconfirmed", "a page no script could read goes to the reviewer and cannot lock");
const j6 = ev.judgeFact(F("permit"), fact({ field: "permit", value: "Northwest Forest Pass", evidence: [E("blog", null)] }), { batch: "zz" });
ok(j6.pre === "no", "a permit counts only from an official page");
const j7 = ev.judgeFact(F("permit"), fact({ field: "permit", value: "Northwest Forest Pass", evidence: [E("usfs", null, { official: true })] }), { batch: "zz" });
ok(j7.level === "locked" && j7.method === "official-1" && !!j7.expires_at, "one official page locks an official field, with an end date");
const j8 = ev.judgeFact(F("hazards"), fact({ field: "hazards", value: "Loose blocks on the ledge at mid-height", evidence: [E("a", null)] }), { batch: "zz" });
ok(j8.pre === "needs" && /safety/.test(j8.needs_review), "a safety fact resting on one publisher goes to the reviewer");
const j9 = ev.judgeFact(F("fa"), fact({ field: "fa", value: "Don Harder", evidence: [E("a", "Don Harder", { names: false }), E("b", "Don Harder", { names: false })] }), { batch: "zz", route: true });
ok(j9.pre === "needs" && /names this climb/.test(j9.needs_review), "a fact whose pages never name the climb goes to the reviewer");
ok(ev.judgeFact(F("anchor"), fact({ field: "anchor", value: "2 bolts with chains", evidence: [E("mountainproject", "2 bolts with chains")] }), { batch: "zy" }).pre === "usable", "an anchor from one publisher is not sent to the reviewer (the owner lets one publisher settle it)");
ok(ev.judgeFact(F("permit"), fact({ field: "permit", value: "x", evidence: [E("countysite", null, { known: false })] }), { batch: "zz" }).pre === "needs", "an official field on a site the team has not classified goes to the reviewer, and cannot lock");
ok(ev.triedGroup("theCrag (403)") === "thecrag" && ev.triedGroup("https://www.mountainproject.com/x") === "mountainproject" && ev.triedGroup("Sloper Climbing") === "sloperclimbing" && ev.triedGroup("x") === null, "a site a researcher tried is recognised by link or by name");
ok(ev.judgeFact(F("bolts"), fact({ field: "bolts", value: 8, evidence: [E("mountainproject", 8)], tried: ["Mountain Project", "theCrag (403)", "rakkup"] }), { batch: "zy" }).level === "locked-1src", "one publisher locks a single-source field once two others were tried");
ok(sources.lookup("https://www.jeffco.us/1196/Clear-Creek-Canyon-Park").official, "a county open-space department in the registry is official");
// does the quote SHOW the value? (every case here is from the first real batch)
const QD = (k, v, q) => ev.quoteDoubt(F(k) || F(k, "area"), v, q);
ok(/FREE/.test(QD("ffa", "Mark Anderson", "FA: Mark Anderson")) && QD("ffa", "Tommy Caldwell", "equipped Kurt Smith, FFA: Tommy Caldwell, 1996") === null, "a first FREE ascent needs a quote that says free: a line reading FA does not show it");
ok(/takeda/.test(QD("ffa", "Pete Takeda, Eric Greene", "the best first free ascent I have ever done")) && QD("fa", "J. Achey, K. Lugbill", "L. Hamilton and S. Weaver, FFA J.Achey, K.Lugbill") === null, "every surname in the value has to be in the quote");
ok(QD("length_m", 34, "steep hand and finger crack (110 feet, 5.12a)") === null && QD("length_m", 136, "450 ft (136 m), 5 pitches") === null && QD("elevation_ft", 6621, "Elevation: 6,621 ft (2,018 m)") === null && QD("rope_length_m", 70, "A 70m rope is a must") === null, "a figure is seen in either unit, with or without a thousands comma");
ok(QD("bolts", 9, "nine bolts to a 2 bolt anchor") === null && /figure 9/.test(QD("bolts", 9, "8 bolts + a 2 bolt anchor")) && /figure 5/.test(QD("bolts", 5, "5.10 climbing past 3 bolts")), "a count is seen spelled out, a different count is not it, and a grade is not a count");
ok(/gap/.test(QD("season_months", [12, 1, 2, 6, 7, 8], "good in the winter or summer")) && QD("season_months", [11, 12, 1, 2, 3], "x") === null && QD("season_months", [5, 6, 7, 8, 9], "x") === null, "a season with a gap in it is read by a person; one run of months, across the new year or not, is fine");
const jq = ev.judgeFact(F("ffa"), fact({ field: "ffa", value: "Mark Anderson", evidence: [E("a", "Mark Anderson", { quote: "FA: Mark Anderson" }), E("b", "Mark Anderson", { quote: "Mark also did the FA" })] }), { batch: "zy" });
ok(jq.pre === "needs" && jq.level === "unconfirmed" && /FREE/.test(jq.needs_review), "a value no quote shows goes to the reviewer and cannot lock, however many publishers were cited");
const jq2 = ev.judgeFact(F("length_m"), fact({ evidence: [E("a", 34), E("b", 34, { quote: "a long pitch" })] }), { batch: "zy" });
ok(jq2.level !== "locked", "two publishers lock a value only when each one's quote shows it");
// the reviewer can lower and never raise
const B = () => ({ id: "t", line: "fill", targets: [{ kind: "route", id: "r1", name: "Godzilla", area_id: "a1", area_name: "Lower Town Wall", state: "washington", discipline: "trad", wanted: ["length_m", "fa", "hazards", "overview"], was: { length_m: null, fa: null, hazards: null, overview: null } }], facts: [], dry: [], texts: [] });
const b1 = B();
b1.facts = [{ ...fact({ id: "f1", evidence: [E("a", 34)] }), ...ev.judgeFact(F("length_m"), fact({ evidence: [E("a", 34)] }), { batch: "zz" }) }];
ev.applyVerdicts(b1, [{ id: "f1", decision: "confirm", page_shows: true }]);
ok(b1.facts[0].final.level !== "locked", "the reviewer's confirm cannot raise an unlocked fact to locked");
const b2 = B();
b2.facts = [{ ...fact({ id: "f1", field: "hazards", value: "x", evidence: [E("a", null)] }), ...j8 }];
ev.applyVerdicts(b2, []);
ok(b2.facts[0].final.usable === false, "a fact that needed the reviewer and got no verdict is not usable");
ev.applyVerdicts(b2, [{ id: "f1", decision: "reject", page_shows: false }]);
ok(b2.facts[0].final.usable === false, "a rejected fact is not usable");
const bd = B();
bd.facts = [{ ...fact({ id: "f1", field: "overview", value: "x", evidence: [E("a", null)] }), pre: "usable", needs_review: "sample", sampled: true, level: "unconfirmed" }, { ...fact({ id: "f2", field: "overview", value: "y", evidence: [E("a", null)] }), pre: "needs", needs_review: "no cited page names this climb", level: "unconfirmed" }];
ev.applyVerdicts(bd, [{ id: "f1", decision: "downgrade", page_shows: true }, { id: "f2", decision: "downgrade", page_shows: true }]);
ok(!bd.facts[0].final.usable && !bd.facts[1].final.usable, "nothing a reviewer doubted is written: a lowered fact is not usable, safety field or not, spot check or not");
const seen10 = Array.from({ length: 400 }, (_, i) => ev.judgeFact(F("crux"), fact({ id: "s" + i, field: "crux", value: "x", evidence: [E("a", null)] }), { batch: "zs" }).sampled).filter(Boolean).length;
const seen3 = Array.from({ length: 400 }, (_, i) => ev.judgeFact(F("crux"), fact({ id: "s" + i, field: "crux", value: "x", evidence: [E("a", null)] }), { batch: "zs", oneIn: 3 }).sampled).filter(Boolean).length;
const seen50 = Array.from({ length: 400 }, (_, i) => ev.judgeFact(F("crux"), fact({ id: "s" + i, field: "crux", value: "x", evidence: [E("a", null)] }), { batch: "zs", oneIn: 50 }).sampled).filter(Boolean).length;
ok(seen3 > seen10 * 2 && seen50 === seen10 && seen10 > 20, `the spot-check share can rise for a field and can never drop below one in ten (${seen10}, ${seen3}, ${seen50} of 400)`);
// one question, one answer: a crag-wide fact is read once and its verdict covers every climb's copy
const bq = B();
bq.targets.push({ ...bq.targets[0], id: "r2", name: "Slow Children" }, { ...bq.targets[0], id: "r3", name: "Elsewhere", area_id: "a2" });
const same = { field: "hazards", value: "Loose blocks above the ledge.", evidence: [E("a", null)] };
bq.facts = [{ ...fact({ ...same, id: "f1" }), pre: "needs", needs_review: "safety field resting on one publisher", level: "unconfirmed" }, { ...fact({ ...same, id: "f2", target: "r2" }), pre: "usable", needs_review: null, level: "unconfirmed" }, { ...fact({ ...same, id: "f3", target: "r3" }), pre: "needs", needs_review: "safety field resting on one publisher", level: "unconfirmed" }];
ok(ev.reviewList(bq).map((x) => x.id).join() === "f1,f3" && /2 climbs/.test(ev.reviewList(bq)[0].climb), "the same fact on two climbs of one crag is one question for the reviewer; another crag's copy is its own");
ev.applyVerdicts(bq, [{ id: "f1", decision: "reject", page_shows: false }]);
ok(!bq.facts[0].final.usable && !bq.facts[1].final.usable && !bq.facts[2].final.usable, "a reject covers every copy at that crag, including one the script had passed; the other crag's copy got no verdict and is not usable");
ev.applyVerdicts(bq, [{ id: "f1", decision: "confirm", page_shows: true }, { id: "f3", decision: "confirm", page_shows: true }]);
ok(bq.facts.every((x) => x.final.usable), "a confirm covers every copy too");
bq.facts[2] = { ...bq.facts[2], pre: "usable", needs_review: null };
ev.applyVerdicts(bq, [{ id: "f1", decision: "downgrade", page_shows: true }]);
ok(!bq.facts[2].final.usable, "a doubt covers another crag's copy resting on the same words, though the script had passed it");
ev.applyVerdicts(bq, [{ id: "f1", decision: "downgrade", page_shows: true }, { id: "f3", decision: "confirm", page_shows: true }]);
ok(bq.facts[2].final.usable, "a crag with its own confirm keeps it");

// ── 5. the copy check ─────────────────────────────────────────────────────────────────────────────────────────
const src = cc.sourceContext([PAGE]);
const facts = new Map([["f1", { id: "f1", value: "110 ft long, gear to 3 inches", evidence: [{ fact: "110 feet, gear to three inches", as_value: null }], final: { usable: true } }], ["f9", { id: "f9", value: "x", evidence: [], final: { usable: false } }]]);
const ct = (value, o = {}) => cc.checkText({ target: "r1", field: "overview", value, facts_used: ["f1"], ...o }, { field: F("overview"), src, facts });
ok(ct("A long single pitch at 110 feet. Bring a rack up to the big hand sizes.").length === 0, "our own sentence from the facts passes");
ok(ct("The route is 110 feet long and protected by gear to three inches.").some((w) => /repeats 8\+ words/.test(w)), "an eight-word run from the source fails");
ok(ct("Godzilla is the classic of the Lower Town Wall. It runs 110 feet.").some((w) => /source sentence, whole/.test(w)) || ct("Godzilla is the classic of the Lower Town Wall. It runs 110 feet.").some((w) => /repeats/.test(w)), "a whole source sentence fails");
ok(ct("A 110 foot pitch with a 5.10 crux at 40 feet.").some((w) => /figure 40/.test(w)), "a figure no fact supports fails");
ok(ct("Mountain Project calls this the best pitch here, at 110 feet.").some((w) => /names a source/.test(w)), "naming a source fails");
ok(ct("Reportedly a 110 foot pitch.").length > 0 || ct("According to trip reports it is 110 feet.").some((w) => /talks about sources/.test(w)), "source talk fails");
ok(ct("A 110 foot pitch.", { facts_used: ["f9"] }).some((w) => /not confirmed/.test(w)), "a text built on an unconfirmed fact fails");
ok(ct("A 110 foot pitch.", { facts_used: [] }).some((w) => /names no fact/.test(w)), "a text that names no fact fails");
const b3 = B();
b3.facts = [{ id: "f1", target: "r1", field: "overview", value: "110 ft long", evidence: [{ fact: "110 feet", found: "exact" }], final: { usable: true } }];
b3.texts = [{ target: "r1", field: "overview", value: "A long single pitch at 110 feet.", facts_used: ["f1"], round: 1, judge: null }];
cc.checkBatch(b3, [PAGE]);
ok(b3.texts[0].copy.status === "retry", "a text the Editor has not read does not pass");
const J = (o) => ({ wording: "ours", factual: "yes", reads: "well", reason: "", ...o });
for (const [bad, fix] of [[{ factual: "no", reason: "'descend by rappel' is in no fact" }, true], [{ reads: "poor", reason: "read twice" }, true], [{ wording: "close", factual: "no", reason: "P3, test 2" }, false], [{ reads: undefined }, false]]) {
  b3.texts[0].judge = J(bad); cc.checkBatch(b3, [PAGE]);
  ok(b3.texts[0].copy.status === "retry" && !!b3.texts[0].copy.fix === fix, `the Editor's ${JSON.stringify(bad)} sends a text back${fix ? " with the reason" : ", and a copying failure is not explained"}`);
}
b3.texts[0].judge = J();
cc.checkBatch(b3, [PAGE]);
ok(b3.texts[0].copy.status === "pass", "a clean text the Editor passes on all three questions passes");
b3.texts[0] = { ...b3.texts[0], value: "The route is 110 feet long and protected by gear to three inches.", round: 2 };
cc.checkBatch(b3, [PAGE]);
ok(b3.texts[0].copy.status === "blank", "a text that fails its second writing is left blank, not written a third time");

// ── 5b. the live editor's line ────────────────────────────────────────────────────────────────────────────────
const LJ = (o) => ({ reads: "well", agrees: "yes", own: "yes", reason: "", ...o }), HZ = F("hazards"), OLD = ["Rock is loose above bolt 3, so it is loose there."];
ok(pr.outcomeOf(LJ()) === "ok" && pr.outcomeOf(LJ({ reads: "poor" })) === "poor" && pr.outcomeOf(null) === "unanswered", "a live text passes only on a clear answer to all three questions");
ok(pr.outcomeOf(LJ({ agrees: "no", reads: "poor" })) === "conflict" && pr.outcomeOf(LJ({ own: "lifted", reads: "poor" })) === "lifted", "a live text that contradicts the page, or reads as lifted, is listed and never reworded");
ok(pr.polishErrors(HZ, OLD, ["Rock is loose above bolt 4."]).some((w) => /figures changed/.test(w)) && pr.polishErrors(HZ, OLD, ["Rock is loose."]).length > 0 && pr.polishErrors(HZ, OLD, ["Loose rock above bolt 3."]).length === 0, "a rewording may not change, lose or add a figure");
const lb = () => ({ id: "x", targets: [{ kind: "route", id: "r1", name: "One", live: { hazards: OLD, overview: "Fine as it is.", crux: "The roof." } }], texts: [] });
const poorOne = (cmp, value = ["Loose rock above bolt 3."]) => { const b = lb(); pr.takeRead(b, [{ target: "r1", field: "hazards", ...LJ({ reads: "poor", reason: "said twice" }) }, { target: "r1", field: "overview", ...LJ() }]); pr.takePolish(b, value ? [{ target: "r1", field: "hazards", value }] : [], cmp ? [{ target: "r1", field: "hazards", ...cmp }] : []); return b; };
const good = poorOne({ same_facts: "yes", reads: "well", reason: "" }), planned = pr.proofPlan(good, "route");
ok(planned.length === 1 && Object.keys(planned[0].set).join() === "hazards" && planned[0].expect.hazards === OLD, "only the reworded text is written, and only over the text that was read");
ok([poorOne({ same_facts: "no", reads: "well", reason: "lost the place" }), poorOne({ same_facts: "yes", reads: "poor", reason: "" }), poorOne(null), poorOne(null, null)].every((b) => !pr.proofPlan(b, "route").length && b.texts[0].outcome === "kept"), "a rewording that is turned down, not compared or never written leaves the live text as it is: never blank");
ok(good.texts.find((t) => t.field === "crux").outcome === "unanswered", "a text nobody answered for is not recorded as read");
const row1 = { id: "r1", hazards: OLD, overview: "Fine.", crux: "" };
ok(pr.openTexts("route", row1).join() === ["overview", "hazards"].sort((a, b) => (FIELDS.findIndex((f) => f.key === a) - FIELDS.findIndex((f) => f.key === b))).join() && !pr.openTexts("route", row1, { locked: new Set(["r1/hazards"]) }).includes("hazards") && !pr.openTexts("route", row1, { seen: new Map([["route:r1/hazards", pr.fingerprint(OLD)]]) }).includes("hazards") && pr.openTexts("route", row1, { seen: new Map([["route:r1/hazards", "old"]]) }).includes("hazards"), "a locked text is not read, nor one already read, until it changes");

// ── 6. stamps and the publisher ───────────────────────────────────────────────────────────────────────────────
const b4 = B();
b4.facts = [
  { id: "f1", target: "r1", field: "length_m", value: 34, evidence: [E("a", 34, { fact: "110 ft" }), E("b", 33.5, { fact: "33.5 m" })], level: "locked", method: "agree-2", pre: "usable", final: { usable: true, level: "locked", method: "agree-2", expires_at: null } },
  { id: "f2", target: "r1", field: "fa", value: "Don Harder, 1972", evidence: [E("a", "Don Harder, 1972", { fact: "FA Don Harder 1972" })], level: "unconfirmed", method: "single-source", pre: "usable", final: { usable: true, level: "unconfirmed", method: "single-source", expires_at: null } },
  { id: "f3", target: "r1", field: "overview", value: "110 ft long", evidence: [E("a", null, { fact: "110 feet" })], level: "unconfirmed", method: "single-source", pre: "usable", final: { usable: true, level: "unconfirmed", method: "single-source", expires_at: null } },
];
b4.texts = [{ target: "r1", field: "overview", value: "A long single pitch at 110 feet.", facts_used: ["f3"], round: 1, copy: { status: "pass", reasons: [], round: 1 } }, ];
for (const s of ["plan", "research", "evidence", "review", "write", "copycheck"]) batch.stamp(b4, s);
ok(batch.stampErrors(b4, "copycheck").length === 0, "a batch that went through every step is clean");
// an answer nobody asked for is refused when the answers are read in, so the evidence step drops nothing and the
// research stamp still holds afterwards (the first real batch stopped here)
const bs = B();
ok(/not asked for/.test(ev.refusal(bs, fact({ field: "grade" })) || "") && ev.refusal(bs, fact({})) === null && /not a climb/.test(ev.refusal(bs, fact({ target: "zz" }))), "an answer for a field that was not asked for, or a climb outside the batch, is refused as it is read in");
bs.facts = [fact({ id: "f1", evidence: [{ url: "https://www.mountainproject.com/route/1/godzilla", quote: "110 ft", as_value: 34 }] })];
batch.stamp(bs, "plan"); batch.stamp(bs, "research");
await ev.checkBatch(bs, { fetchText: async () => "Godzilla is 110 ft of crack climbing on the Lower Town Wall." });
bs.published = { ok: true }; batch.stamp(bs, "publish"); const kept_ = !!bs.published; batch.stamp(bs, "research"); ok(kept_ && !bs.published, "a preview is thrown away once an earlier step runs again");
batch.stamp(bs, "evidence");
ok(batch.stampErrors(bs, "evidence").length === 0 && bs.facts.length === 1 && bs.facts[0].pre, "the evidence step judges the facts without changing what the research step signed");
const p4 = pub.buildPublish(b4);
// the last look: a batch checked under older rules is held to today's
const bh = JSON.parse(JSON.stringify(b4));
bh.facts[0].evidence.forEach((e) => { e.quote = "a long pitch"; });
const ph = pub.buildPublish(bh);
ok(!ph.routeJob.some((r) => "length_m" in r.set) && ph.held.length === 1 && /figure 34/.test(ph.held[0].why), "at publish, a value its quotes do not show is held back, not written");
bh.facts[0].verdict = { decision: "confirm", page_shows: true };
ok(pub.buildPublish(bh).routeJob.some((r) => r.set.length_m === 34), "unless a reviewer read the page and confirmed it");
ok(p4.routeJob.length === 1 && p4.routeJob[0].set.length_m === 34 && p4.routeJob[0].expect.length_m === null, "a blank is filled, and the write proves it was still blank");
ok(p4.routeJob[0].expect.area_id === "a1" && p4.routeJob[0].expect.name === "Godzilla", "every write names the climb and its area");
ok(p4.enrich.r1 && p4.enrich.r1.area === "a1" && p4.enrich.r1.set.fa === "Don Harder, 1972" && p4.enrich.r1.set.overview, "text and enrich columns go through enrich:apply with the area asserted");
const led = [...(p4.ledgerOnly.r1?.ledger || []), ...(p4.enrich.r1.ledger || [])];
ok(led.find((e) => e.field === "length_m")?.level === "locked" && led.find((e) => e.field === "fa")?.level === "unconfirmed", "two publishers lock; one is recorded as unconfirmed");
ok(!led.some((e) => e.field === "overview" && e.level !== "unconfirmed"), "prose never locks");
const rapLock = pub.ledgerEntry(F("rappels"), "One 30 m rappel from the chains.", [{ evidence: [E("a", null, { fact: "30 m rappel" }), E("b", null, { fact: "one rappel" })], final: { usable: true, level: "locked", method: "agree-2", expires_at: null } }]);
ok(rapLock && rapLock.level === "unconfirmed", "a written text is recorded with its pages and never locked, even when two publishers are cited");
b4.texts[0].copy.status = "blank";
ok(pub.buildPublish(b4).enrich.r1.set.overview === undefined && pub.buildPublish(b4).counts.blank === 1, "a text that failed the copy check is not published");
ok(batch.stampErrors(b4, "copycheck").some((e) => /copycheck: the batch changed/.test(e)), "a batch edited after a step checked it is refused");
const b5 = B();
batch.stamp(b5, "plan");
ok(batch.stampErrors(b5, "copycheck").length === 5, "a batch that skipped steps is refused");
let refused = false;
try { await pub.publishBatch(b5, { print: () => {} }); } catch { refused = true; }
ok(refused, "the publisher refuses a batch with a missing step");
// verify line: nothing is written to a page
const b6 = B();
b6.line = "verify";
b6.targets[0].stored = { length_m: 60, fa: "Don Harder, 1972" };
b6.targets[0].wanted = ["length_m", "fa"];
b6.facts = [b4.facts[0], { ...b4.facts[1], evidence: [E("a", "Don Harder, 1972", { fact: "FA" }), E("b", "Don Harder, 1972", { fact: "FA" })], level: "locked", method: "agree-2", final: { usable: true, level: "locked", method: "agree-2", expires_at: null } }];
const p6 = pub.buildPublish(b6);
ok(!p6.routeJob.length && !Object.keys(p6.enrich).length, "a re-check writes nothing to a page");
ok(p6.parked.some((p) => p.field === "length_m") && p6.counts.confirmed_live === 1 && p6.ledgerOnly.r1.ledger[0].field === "fa", "a live value that disagrees goes to the owner; one that agrees is locked as it stands");

const b7 = B();
b7.line = "verify"; b7.targets[0].stored = { pitches: 0 }; b7.targets[0].wanted = ["pitches"];
b7.facts = [{ ...b4.facts[0], field: "pitches", value: 1 }];
const p7 = pub.buildPublish(b7);
b7.targets[0].stored = { pitches: 2 };
const partFact = (id, field, value) => ({ id, target: "rp", field, value, evidence: [{ url: "https://x.gov/a", publisher: "x", group: "x", official: true, found: "exact", quote: String(value) }], final: { usable: true, level: "locked", method: "official-1" } });
const bp = { id: "dt-part", line: "fill", texts: [], targets: [{ kind: "route", id: "rp", area_id: "a", discipline: "sport", wanted: ["access"], was: { access: null } }], facts: [partFact("a1", "access.closures", "Closed during releases"), partFact("a2", "access.closures", "Releases come most years"), partFact("a3", "access.land_manager", "Agency One"), partFact("a4", "access.land_manager", "Agency Two")] };
const pp = pub.buildPublish(bp), partSet = (pp.routeJob.find((r) => r.id === "rp") || { set: {} }).set.access || {};
ok(partSet.closures === "Closed during releases; Releases come most years", "two confirmed closure facts are joined, the last does not replace the first");
ok(partSet.land_manager === undefined && pp.parked.some((x) => x.field === "access.land_manager"), "any other part with two confirmed values is left out and listed");
ok(!p7.parked.length && !p7.counts.confirmed_live && pub.buildPublish(b7).parked.length === 1, "0 pitches is nothing recorded, not a figure a publisher disagrees with; 2 against 1 is");

// ── 7. the research log, the scoreboard, the queue ────────────────────────────────────────────────────────────
b4.texts[0].copy.status = "pass";
b4.published = { applied: true, fields: ["r1/length_m", "r1/fa", "r1/overview"] };
const now = new Date("2026-12-26T12:00:00Z"), entries = learn.logEntries(b4, now);
ok(entries.length === 4 && entries.find((e) => e.field === "hazards").outcome === "dry" && entries.find((e) => e.field === "fa").outcome === "published", "every asked-for field is logged with what happened");
learn.appendLog("washington", entries);
const log = learn.readLog("washington");
ok(learn.alreadyLooked(log, "r1", "hazards", new Date("2027-01-15")) && !learn.alreadyLooked(log, "r1", "hazards", new Date("2027-08-01")), "a dry field is left alone for six months, then tried again");
ok(learn.alreadyLooked(log, "r1", "fa", new Date("2030-01-01")), "a published field is not researched again");
const open = plan.openFields("route", { id: "r1", discipline: "trad", pitches: 1, length_m: null, fa: null, hazards: null, crux: null, overview: "x" }, "trad", "fill", { locked: new Set(["r1/crux"]), log, now: new Date("2027-01-15") });
ok(!open.wanted.includes("hazards") && open.skipped.includes("hazards"), "the planner skips what was already looked at");
ok(!open.wanted.includes("crux") && !open.wanted.includes("overview") && !open.wanted.includes("grade"), "the planner skips locked fields, filled fields and classifications");
ok(plan.openFields("route", { id: "r2", discipline: "bouldering", landing: null }, "bouldering", "fill", { locked: new Set(), log }).wanted.includes("landing") && !plan.openFields("route", { id: "r2", discipline: "bouldering" }, "bouldering", "fill", { locked: new Set(), log }).wanted.includes("rappels"), "fields follow the discipline (a boulder has a landing and no rappels)");
const sb = learn.scoreBatch(learn.emptyBoard(), b4);
ok(learn.scoreBatch(sb, b4).batches.length === 1, "a batch is scored once");
ok(learn.byPublisher(sb).get("a").confirmed === 3 && learn.diversity(sb).publishers === 2, "the scoreboard counts confirmed facts per publisher");
const heavy = learn.emptyBoard();
heavy.cells["mountainproject|fa|crag"] = { cited: 90, found: 90, unread: 0, confirmed: 80, turned_down: 10 };
heavy.cells["americanalpineclub|fa|crag"] = { cited: 10, found: 8, unread: 2, confirmed: 8, turned_down: 0 };
const rank = learn.rankSources(heavy, "fa", "trad", "washington");
ok(rank.length > 1 && rank.findIndex((r) => r.group === "mountainproject") > 0 && rank.find((r) => r.group === "mountainproject").last, "a publisher supplying most facts is tried last");
ok(rank.every((r) => r.unreadable || sources.publisherById(r.id).read === "fetch"), "a site that refuses scripts is marked, not ranked");
const lowSb = learn.emptyBoard();
lowSb.fields["crowds|crag"] = { wanted: 400, facts: 3, usable: 2, published: 2, dry: 397, blank: 0 };
lowSb.fields["fa|crag"] = { wanted: 400, facts: 300, usable: 250, published: 240, dry: 100, blank: 0 };
ok(learn.lowYield(lowSb).has("crowds|crag") && !learn.lowYield(lowSb).has("fa|crag"), "a field nobody publishes is dropped by measurement, a productive one is kept");
const pri = [{ id: "ut_a", name: "A", state: "utah", routes: 900, priority: 9000, discs: { trad: 900 } }, { id: "ut_b", name: "B", state: "utah", routes: 500, priority: 5000, discs: { trad: 500 } }, { id: "nu_a", name: "N", state: "nu", routes: 30, priority: 300, discs: { trad: 30 } }, { id: "wa_p", name: "Peak", state: "washington", routes: 40, priority: 200, discs: { alpine: 40 } }];
ok(plan.pickArea(pri, {}).id === "ut_a", "the queue starts with the area that lacks the most");
ok(plan.pickArea(pri, { turns: { utah: 60 }, n: 60 }).state !== "utah", "a state that has had many turns yields to the others");
ok(plan.pickArea(pri, { n: 3 }).id === "wa_p" && plan.pickArea(pri, { n: 3 }).focus === "mountain", "every fourth batch goes to the mountain disciplines");
ok(plan.pickArea(pri, { done: { ut_a: { at: new Date().toISOString() } } }).id === "ut_b", "an area with nothing open is left alone");
ok(plan.pickArea(pri, { visits: { ut_a: 1 } }).id === "ut_b" && plan.pickArea(pri, { visits: { ut_a: 1, ut_b: 1 } }).id === "ut_a", "a visited area lets the state's next one go first, then comes round again");
ok(plan.cameUpDry({ line: "fill", published: { applied: true, fields: [] } }) && !plan.cameUpDry({ line: "fill", published: { applied: true, fields: Array(40).fill("a/b") } }) && !plan.cameUpDry({ line: "verify", published: { applied: true, fields: [] } }), "a fill that publishes almost nothing rests its area; a re-check does not");
// A pitch list with no numbers is numbered by its order; a half-numbered one is refused, and so is a row with no notes.
ok(shapeErrors(F("pitch_detail"), numberPitches([{ notes: "The ramp." }, { notes: "The pillar." }])).length === 0 && numberPitches([{ notes: "a" }, { notes: "b" }])[1].pitch === 2, "an unnumbered pitch list is numbered by its order");
ok(shapeErrors(F("pitch_detail"), numberPitches([{ pitch: 1, notes: "a" }, { notes: "b" }])).length === 1 && shapeErrors(F("pitch_detail"), [{ pitch: 1 }]).length === 1, "a half-numbered pitch list, or a row with no notes, is refused");
ok(needsWriter(F("overview")) && !needsWriter(F("length_m")) && shapeErrors(F("pitches"), 0).length > 0 && relevant(F("bolts"), { discipline: "sport" }) && !relevant(F("bolts"), { discipline: "toprope" }), "field shapes and relevance");
// WHICH FIELDS A CLIMB HAS follows the app's own rule (lib/fieldScope.js), pinned here for every kind of climb.
{
  const on = (k, t) => relevant(F(k), t), scr = { discipline: "scrambling", grade: "Class 3" }, walk = { discipline: "mountaineering", grade: "Class 2" };
  ok(on("descent_text", scr) && on("pitch_detail", scr) && on("descent_text", walk) && on("pitch_detail", walk), "a scramble and a walk-up have a descent and route sections");
  ok(!on("detailed_rack", scr) && !on("rope_length_m", scr) && !on("rappels", scr) && !on("rope_note", scr), "a scramble is asked no rack, rope or rappels");
  ok(!on("rope_length_m", walk) && !on("detailed_rack", walk) && on("rope_length_m", { ...walk, glacier_travel: "yes" }), "a Class 1-3 walk-up has a rope only when it crosses a glacier");
  ok(on("bolts", { discipline: "trad" }) && !on("ffa", { discipline: "sport" }) && on("ffa", { discipline: "alpine" }) && !on("detailed_rack", { discipline: "sport" }), "bolts on trad, no first free ascent or rack list on sport, a first free ascent on alpine");
  ok(on("emergency", { discipline: "sport" }) && on("crux", { discipline: "bouldering" }) && on("landing", { discipline: "bouldering" }) && !on("anchor", { discipline: "bouldering" }) && !on("pitch_detail", { discipline: "bouldering" }), "emergency details on every climb; a boulder has a landing and no anchor or pitches");
  ok(!on("descent_text", { discipline: "sport", pitches: 1 }) && on("descent_text", { discipline: "sport", pitches: 4 }) && on("descent_text", { discipline: "aid", pitches: 1 }), "a descent on multi-pitch sport and on every aid line, not on a single sport pitch");
  ok(!on("gain_ft", { discipline: "ice", pitches: 2, grade: "WI4", ice_grade: "WI4" }) && on("gain_ft", { discipline: "ice", pitches: 6, grade: "AI3", ice_grade: "AI3" }) && on("prot_rating", { discipline: "ice" }), "waterfall ice takes the crag page; alpine ice takes the mountain plan");
  ok(!on("pro_tips", { discipline: "sport" }) && on("pro_tips", { discipline: "sport", pro_tips: ["x"] }) && !on("best_season", { discipline: "alpine" }), "a merged field is re-checked where one is stored and never filled where none is");
  ok(F("timing").write === "owner" && F("seasonal_hazards").write === "owner" && F("crowds").shape === "object" && shapeErrors(F("crowds"), "Busy on weekends").length > 0, "the three object columns never take a sentence");
  ok(shapeErrors(F("season"), "Jun-early Aug").length === 0 && shapeErrors(F("season"), "Jul-Sep (best).").length > 0 && shapeErrors(F("length_m"), 27.4).length > 0 && shapeErrors(F("location"), "x".repeat(161)).length > 0, "a window, a length and a location keep the app's limits");
  ok(shapeErrors(F("start_type"), "Sit").length === 0 && shapeErrors(F("start_type"), "two sidepulls").length > 0, "a boulder's start is Sit or Stand, never the starting holds");
  ok(shapeErrors(F("approach_variants"), [{ name: "a", primary: true }, { name: "b", primary: true }]).length > 0 && shapeErrors(F("rappel_detail"), [{ n: 1, length: 30 }]).length > 0, "two primary ways in, or a rappel row keyed length, are refused");
  ok(shapeErrors(F("rappel_detail"), [{ n: 1, lengthM: 30, notes: "To the ledge." }, { n: 2, lengthM: 61, notes: "To the ground." }]).length > 0 && shapeErrors(F("rappel_detail"), [{ n: 1, lengthM: 25, notes: "Two 60 m ropes reach the ground from here." }]).length > 0 && shapeErrors(F("rappels"), "Two double-rope rappels down the route.").length > 0 && shapeErrors(F("rappel_detail"), [{ n: 1, lengthM: 30, notes: "To the ledge." }, { n: 2, lengthM: 35, notes: "To the ground." }]).length === 0 && shapeErrors(F("rappels"), "A single rope does not reach the stations on this descent, and no single-rope stations are recorded.").length === 0 && shapeErrors(F("rappels"), "Three rappels on a single 70 m rope used doubled.").length === 0, "the Rappels section describes one rope only: a station past 37 m or two-rope wording is refused, the fixed sentence for a two-rope descent is not");
  ok(shapeErrors(F("detailed_rack"), "A dozen draws. The belayer should wear a helmet.").length === 1 && shapeErrors(F("detailed_rack"), "Deep water.").length === 1 && shapeErrors(F("detailed_rack"), "Doubles to #3, a set of nuts and long slings.").length === 0 && shapeErrors(F("detailed_rack"), "No rope or rack needed for the standard scramble.").length === 0, "Rack holds protection only: a helmet or the water below is refused, a rack and a no-rack statement are not");
}

{
  const sheet = pub.readingSheet({ targets: [{ id: "r1", kind: "route", name: "Arete", grade: "5.9", area_name: "Crag" }], texts: [{ target: "r1", field: "beta", value: "Start left.", facts_used: ["f2"] }],
    facts: [{ id: "f1", target: "r1", field: "bolts", value: 7, final: { usable: true }, evidence: [{ quote: "7 bolts", publisher: "P", found: "exact" }, { quote: "gone", found: false }] }, { id: "f2", target: "r1", field: "beta", value: "x", final: { usable: true }, evidence: [{ quote: "begin on the left", publisher: "P", found: "exact" }] }, { id: "f3", target: "r1", field: "bolts", value: 9, final: { usable: false }, evidence: [] }] }, ["r1/bolts", "r1/beta"]);
  ok(/Arete/.test(sheet) && /beta: Start left\./.test(sheet) && /"begin on the left"/.test(sheet) && /bolts: 7\n\s+"7 bolts"/.test(sheet) && !/gone|9"/.test(sheet), "the reading sheet shows each value to be written beside the quotes it rests on");
}

// ── two sessions at once, kept going by the manager ───────────────────────────────────────────────────────────
{
  const { tryLock, unlock, withLock } = await import("./lock.mjs"), auto = await import("./auto.mjs"), { spawnSync } = await import("node:child_process");
  const other = (body) => spawnSync(process.execPath, ["--input-type=module", "-e", `const { tryLock, withLock } = await import(${JSON.stringify(new URL("./lock.mjs", import.meta.url).href)}); ${body}`], { env: process.env, encoding: "utf8" });
  ok(tryLock("files") && other('process.stdout.write(String(tryLock("files")))').stdout === "false", "a second process does not get a lock that is held");
  ok(tryLock("files"), "the process that holds a lock may take it again");
  unlock("files");
  ok(other('process.stdout.write(String(tryLock("files")))').stdout === "false", "and still holds it until the outer use ends");
  unlock("files");
  ok(other('process.stdout.write(String(tryLock("files")))').stdout === "true", "a released lock is free");
  other('tryLock("files"); process.kill(process.pid, "SIGKILL")');
  ok(fs.existsSync(path.join(batch.dir("locks"), "files.lock")) && tryLock("files"), "a lock whose owner died is taken over");
  unlock("files");
  let left = null;
  await withLock("files", async () => { left = "x"; }).then(() => { left = tryLock("files"); unlock("files"); });
  ok(left === true && !fs.existsSync(path.join(batch.dir("locks"), "files.lock")), "an async holder releases when it finishes");
  throws(() => withLock("files", () => { throw new Error("x"); }), "a failing holder passes its error on");
  ok(!fs.existsSync(path.join(batch.dir("locks"), "files.lock")), "and releases the lock");

  // the database gate: a command that was killed must not keep a place, and nobody else's place is touched
  const { deadSlots, takePlace } = await import("./gate.mjs");
  const slots = [{ name: "data-team-11" }, { name: "data-team-22" }, { name: "review-autopilot" }, { name: "data-team-x" }], live = (p) => p === 22;
  ok(deadSlots(slots, live).join() === "data-team-11", "only the place of a data-team command that died is given back");
  let taken = [{ name: "note-a" }, { name: "note-b" }], turns = 0;
  const gate = { slots: () => taken, release: (n) => { taken = taken.filter((s) => s.name !== n); }, tryAcquire: async (n) => (taken.length < 2 ? (taken.push({ name: n }), { granted: true }) : { granted: false, why: "full" }) };
  // while it waits, one place passes to a data-team command that then dies: it must not wait for the 3-hour expiry
  await takePlace(gate, "data-team-22", { isAlive: live, say: () => {}, wait: async () => { if (++turns > 3) throw new Error("still waiting"); taken = [{ name: "note-a" }, { name: "data-team-11" }]; } });
  ok(turns === 1 && taken.map((s) => s.name).join() === "note-a,data-team-22", "a place whose holder dies during the wait is given back and taken");

  const cfg = { sessions: 2, perDay: 4, gapMinutes: 10, maxHours: 8, shortMinutes: 15, restMinutes: 120 }, t = Date.parse("2026-12-30T12:00:00Z"), at = (min) => new Date(t - min * 60000).toISOString();
  const run = (m, e) => ({ at: at(m), ...(e == null ? {} : { ended: at(e) }) }), may = (r) => auto.mayStart(r, t, cfg).ok;
  ok(may([]) && may([run(60)]) && !may([run(60), run(30)]), "two sessions are kept going, never three");
  ok(!may([run(5)]) && !may([run(1000, 900), run(800, 700), run(600, 500), run(400, 300)]), "a gap between starts, and a limit a day");
  ok(!may([run(60, 55), run(40, 35)]) && may([run(300, 295), run(200, 195)]) && may([run(200, 100), run(40, 35)]), "two sessions that end at once make the next one wait");
  const job = (m, tasks) => ({ updatedAt: at(m), inFlight: { tasks } }), w = (state, j) => auto.atWork(run(120), { state }, j, t, cfg);
  ok(w("working", null) && w("blocked", job(60, 1)) && w("done", job(60, 1)) && !w("blocked", job(60, 0)) && !w("done", job(60, 0)) && !w("failed", job(60, 1)), "a session waiting for its agents is at work; one with nothing in flight has ended");
  ok(!auto.atWork(run(500), { state: "working" }, null, t, cfg) && !auto.atWork(run(60), undefined, null, t, cfg), "one past its hours, or gone, no longer holds a place");
  const pr = (o) => auto.shipStep({ state: "OPEN", mergeable: "MERGEABLE", files: ["records/undo/a.json"], checks: ["pass", "skipping"], ...o });
  ok(pr({}) === "merge" && pr({ checks: [] }) === "wait" && pr({ checks: ["skipping"] }) === "wait" && pr({ checks: ["pass", "pending"] }) === "wait" && pr({ mergeable: "UNKNOWN" }) === "wait" && pr({ state: "MERGED" }) === "merged", "records merge only when every check has passed");
  ok([{ files: ["records/undo/a.json", "lib/db.js"] }, { files: [] }, { files: ["records/undo.mjs"] }, { checks: ["pass", "fail"] }, { mergeable: "CONFLICTING" }, { state: "CLOSED" }].every((o) => /^stuck/.test(pr(o))), "a records pull request that touches code, fails or conflicts is never merged");
  const two = [{ id: "a", state: "x", priority: 9, routes: 9 }, { id: "b", state: "x", priority: 1, routes: 9 }];
  ok(plan.pickArea(two, {}, { busy: new Set(["a"]) }).id === "b" && plan.pickArea(two, {}, {}).id === "a", "an area another session is working is passed over");
}

fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error(`check:data-team: ${failed} of ${n} checks failed`); process.exit(1); }
console.log(`check:data-team: ${n} checks passed (${FIELDS.length} fields, ${sources.REGISTRY.length} publishers, ${Object.keys(RUNS_AT).length} roles)`);
