// scripts/lib/planted-bugs.mjs — the one safe way for a suite in scripts/oneoff/ to plant a bug in a real source file.
//
// A planted-bug suite edits the app's source, runs a guard over it, and puts the file back. There were 119 copies of
// that loop and most had no way back from an interruption, so a killed run left the bug in the real file.
//
// 1. IMPORTING THIS FILE IS THE SAFETY NET. The first time the suite writes over a file of this checkout, the file as
//    it was is saved on disk (inside this checkout's own git folder). It is put back when the suite ends, however it
//    ends: finished, thrown, Ctrl-C, or a polite stop. A hard kill cannot be caught by any program, so then the
//    NEXT suite to start puts the file back first, and check:injection-anchors fails until somebody does.
//    A file is only ever put back over the text the suite itself wrote. If it changed again since, somebody has been
//    working in it: it is left alone, and the saved copy is named.
// 2. runPlantedBugs({ guard, cases }) is the loop itself, for new suites:
//      { name, file, find, repl, expect: /text the guard's failure must contain/ }   the guard must fail, saying this
//      { name, file, find, repl, expect: null }                                      must stay silent
//      { name, edits: [[file, find, repl], ...], expect }                            more than one edit
//    `args` (on the suite, or on one case) is passed to the guard: a slow browser guard's shorter walk, say. The clean
//    run a case is compared with is made with the same args.
//
//   node scripts/lib/planted-bugs.mjs --restore   puts back what a killed suite left behind
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
export const ROOT = path.resolve(path.dirname(SELF), "..", "..");
// The unpatched functions: everything in here uses these, so the net never records its own writes.
const real = { writeFileSync: fs.writeFileSync, readFileSync: fs.readFileSync, rmSync: fs.rmSync, copyFileSync: fs.copyFileSync, existsSync: fs.existsSync };
const sha = (buf) => crypto.createHash("sha1").update(buf).digest("hex");

// A worktree's `.git` is a file naming its own folder, so two worktrees never share a journal.
function gitDir() {
  const p = path.join(ROOT, ".git");
  if (!real.existsSync(p)) return null;
  if (fs.statSync(p).isDirectory()) return p;
  const m = /^gitdir:\s*(.+)$/m.exec(real.readFileSync(p, "utf8"));
  return m ? path.resolve(ROOT, m[1].trim()) : null;
}
const HOME = gitDir() && path.join(gitDir(), "planted-bugs");
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };

/** Journals on disk: { dir, pid, suite, files: { rel: { saved, wrote } } }, a live run's included. */
export function journals() {
  if (!HOME || !real.existsSync(HOME)) return [];
  const out = [];
  for (const d of fs.readdirSync(HOME)) {
    const f = path.join(HOME, d, "index.json");
    // A run killed before its first record has nothing planted: the record is written before the file is.
    if (real.existsSync(f)) out.push({ dir: path.join(HOME, d), ...JSON.parse(real.readFileSync(f, "utf8")) });
  }
  return out;
}
export const abandoned = () => journals().filter((j) => j.pid !== process.pid && !alive(j.pid));

/** Puts one journal's files back. Returns { back: [], left: [] }; the journal goes only when nothing was left. */
function putBack(j) {
  const back = [], left = [];
  for (const [rel, r] of Object.entries(j.files)) {
    const abs = path.join(ROOT, rel);
    const was = r.saved ? real.readFileSync(path.join(j.dir, r.saved)) : null;
    const now = real.existsSync(abs) ? real.readFileSync(abs) : null;
    if (was && now && was.equals(now)) continue;
    if (!was && !now) continue;
    if ((now ? sha(now) : "gone") !== r.wrote) { left.push(rel + (r.saved ? " (saved copy: " + path.join(j.dir, r.saved) + ")" : "")); continue; }
    if (was) real.writeFileSync(abs, was); else real.rmSync(abs, { force: true });
    back.push(rel);
  }
  if (!left.length) real.rmSync(j.dir, { recursive: true, force: true });
  return { back, left };
}

/** Puts back everything killed runs left. */
export function restoreAbandoned(say = console.error) {
  let left = 0;
  for (const j of abandoned()) {
    const r = putBack(j);
    for (const f of r.back) say(`planted-bugs: ${j.suite} was killed and left a planted bug in ${f}. Put back.`);
    for (const f of r.left) say(`planted-bugs: ${j.suite} was killed over ${f}, and the file has changed since. Left alone: look at it by hand, then delete ${j.dir}`);
    left += r.left.length;
  }
  return left;
}

let journal = null;
function record(target) {
  if (!HOME || typeof target !== "string" && !(target instanceof URL)) return null;
  const abs = target instanceof URL ? fileURLToPath(target) : path.resolve(target);
  const rel = path.relative(ROOT, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel) || /^(\.git|node_modules)(\/|$)/.test(rel)) return null;
  if (!journal) {
    const dir = path.join(HOME, String(process.pid));
    fs.mkdirSync(dir, { recursive: true });
    journal = { dir, pid: process.pid, suite: path.basename(process.argv[1] || "a suite"), files: {} };
  }
  if (!journal.files[rel]) {
    const saved = real.existsSync(abs) ? Object.keys(journal.files).length + ".orig" : null;
    if (saved) real.copyFileSync(abs, path.join(journal.dir, saved));
    journal.files[rel] = { saved, wrote: null };
  }
  return { abs, rel };
}
// Written BEFORE the edit, so a kill between the two finds a record. `wrote` is what the file is about to hold.
function note(rel, wrote) {
  journal.files[rel].wrote = wrote;
  real.writeFileSync(path.join(journal.dir, "index.json"), JSON.stringify({ pid: journal.pid, suite: journal.suite, files: journal.files }));
}

function install() {
  const busy = journals().find((j) => j.pid !== process.pid && alive(j.pid));
  if (busy) { console.error(`REFUSED: ${busy.suite} (process ${busy.pid}) is planting bugs in this checkout now, and two at once would each save the other's bug as the original.`); process.exit(1); }
  if (restoreAbandoned()) process.exit(1);

  fs.writeFileSync = function (target, data, opts) {
    const t = typeof target === "number" ? null : record(target);
    if (t) note(t.rel, sha(typeof data === "string" ? Buffer.from(data, typeof opts === "string" ? opts : (opts && opts.encoding) || "utf8") : data));
    return real.writeFileSync.call(fs, target, data, opts);
  };
  fs.copyFileSync = function (from, to, ...rest) {
    const t = record(to);
    if (t) note(t.rel, sha(real.readFileSync(from)));
    return real.copyFileSync.call(fs, from, to, ...rest);
  };
  for (const k of ["rmSync", "unlinkSync"]) {
    const was = fs[k];
    fs[k] = function (target, ...rest) {
      const t = record(target);
      if (t) note(t.rel, "gone");
      return was.call(fs, target, ...rest);
    };
  }
  syncBuiltinESMExports();   // suites that wrote `import { writeFileSync } from "fs"` get these too

  process.on("exit", () => {
    if (!journal) return;
    const r = putBack(journal);
    // Silence is the normal case: the suite put its own files back.
    for (const f of r.back) console.error(`planted-bugs: put ${f} back as it was.`);
    for (const f of r.left) console.error(`planted-bugs: ${f} is not what this suite last wrote, so it was left alone.`);
  });
  for (const [s, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]]) process.on(s, () => process.exit(code));
}

const run = (guard, args = []) => {
  try { return { code: 0, out: execFileSync("node", [path.join(ROOT, guard), ...args], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64e6 }) }; }
  catch (e) { return { code: e.status ?? 1, out: String(e.stdout || "") + String(e.stderr || "") }; }
};

/** Runs every case and exits: 0 when each did what it declared. */
export function runPlantedBugs({ guard, cases, args = [] }) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const cleanRuns = new Map();
  const cleanFor = (a) => {
    const key = JSON.stringify(a);
    if (!cleanRuns.has(key)) {
      const r = run(guard, a);
      if (r.code !== 0) { console.error(`REFUSED: ${[guard, ...a].join(" ")} already fails with nothing planted, so no case would mean anything.\n${r.out.slice(-1500)}`); process.exit(2); }
      cleanRuns.set(key, r);
    }
    return cleanRuns.get(key);
  };
  let bad = 0, ran = 0;
  for (const c of cases) {
    if (only.length && !only.some((o) => c.name.includes(o))) continue;
    ran++;
    const wrong = (why) => { console.log(`  FAIL  ${c.name}: ${why}`); bad++; };
    if (c.expect === undefined) { wrong("says neither what the guard must report nor (expect: null) that it must stay silent"); continue; }
    const cArgs = c.args || args;
    const clean = cleanFor(cArgs);
    if (c.expect && c.expect.test(clean.out)) { wrong("what it expects is already printed by a clean run, so it cannot tell the two apart"); continue; }
    const texts = new Map(), before = new Map();
    let broken = null;
    for (const [file, find, repl] of c.edits || [[c.file, c.find, c.repl]]) {
      if (!before.has(file)) { const s = real.readFileSync(path.join(ROOT, file), "utf8"); before.set(file, s); texts.set(file, s); }
      const n = texts.get(file).split(find).length - 1;
      if (n !== 1) { broken = `its anchor is in ${file} ${n} times, not once`; break; }
      texts.set(file, texts.get(file).replace(find, () => repl));
    }
    if (!broken && [...texts].every(([f, s]) => s === before.get(f))) broken = "its edit changes nothing";
    if (broken) { wrong(broken); continue; }
    let r;
    try { for (const [f, s] of texts) fs.writeFileSync(path.join(ROOT, f), s); r = run(guard, cArgs); }
    finally { for (const [f, s] of before) fs.writeFileSync(path.join(ROOT, f), s); }
    if (c.expect === null) { if (r.code === 0) console.log(`  ok    ${c.name}: silent, as it must be`); else wrong("the guard failed on correct code\n" + r.out.slice(-600)); }
    else if (r.code === 0) wrong("MISSED, the guard passed");
    else if (!c.expect.test(r.out)) wrong("the guard failed, but for another reason\n" + r.out.slice(-600));
    else console.log(`  ok    ${c.name}: caught`);
  }
  if (!ran) { console.error("no such case. Known: " + cases.map((c) => c.name).join(" | ")); process.exit(2); }
  console.log(bad ? `\nFAIL: ${bad} of ${ran} case(s) wrong` : `\nok: ${ran}/${ran}`);
  process.exit(bad ? 1 : 0);
}

const started = process.argv[1] && real.existsSync(process.argv[1]) ? fs.realpathSync(process.argv[1]) : "";
if (started === fs.realpathSync(SELF)) {
  if (!process.argv.includes("--restore")) { console.log("usage: node scripts/lib/planted-bugs.mjs --restore"); process.exit(2); }
  const n = abandoned().length;
  const left = restoreAbandoned(console.log);
  if (!n) console.log("Nothing to put back.");
  process.exit(left ? 1 : 0);
// Only a suite gets the net. The guards read journals through this file and must not have their own writes watched.
} else if (/^inject-.*\.mjs$/.test(path.basename(process.argv[1] || ""))) install();
