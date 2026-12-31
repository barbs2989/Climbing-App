// THE DATA TEAM RUNS ITSELF (owner, 2026-12-30: "figure out a way to set them up automatically", "start them more often").
// Called by the agent team's manager (scripts/system-watch.mjs) on every full pass, every five minutes. It does two things:
//
//   KEEPS SESSIONS GOING. CFG.dataTeam.sessions data managers run at once; when one finishes, the next pass starts another.
//   Each does ONE rhythm (three fills, a re-check, a proofread, a rules audit) and ends, so none grows without end.
//   SHIPS THEIR RECORDS. The data itself goes live through the publisher; the research log, scoreboard, queue and undo
//   files are committed here and merged once every check is green. No session commits or pushes.
//
// All sessions work in ONE checkout of their own (~/dev/climbmatch-data-team), so each reads what the others have logged;
// lock.mjs keeps them off each other. Stop them: "Pause the team" on the Review desk, or dataTeam.enabled in
// scripts/system-team/config.json. A session already running finishes its rhythm.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { tryLock, unlock } from "./lock.mjs";

export const HOME_WT = process.env.DATA_TEAM_WORKTREE || path.join(os.homedir(), "dev", "climbmatch-data-team");
export const BRANCH = "data-team-auto";
/** The only folders a records pull request may touch: it is merged on green checks with no reviewer. */
export const RECORDS = ["data/research/data-team", "records/undo", "audits/route-breakdown"];
export const recordsOnly = (files) => files.length > 0 && files.every((f) => RECORDS.some((r) => f.startsWith(r + "/")));

const MIN = 60000;
/**
 * Is a session still at work? `listed` is its row in `claude agents`, `job` its own state file. A manager waiting for
 * a round of agents reads as "blocked" or "done" with a task in flight: that one is working, and counting it as
 * finished would start a new session every pass.
 */
export function atWork(run, listed, job, now, cfg) {
  if (now - Date.parse(run.at) > cfg.maxHours * 3600e3) return false;
  if (!listed) return now - Date.parse(run.at) < 10 * MIN;   // only just started, or gone
  if (["exited", "failed", "stopped"].includes(listed.state)) return false;
  if (!["done", "blocked"].includes(listed.state)) return true;
  if (job && job.inFlight && job.inFlight.tasks > 0) return true;
  return !!job && now - Date.parse(job.updatedAt) < 10 * MIN;
}
/** Start one now? `runs` = every start on record, with `ended` once it stopped. */
export function mayStart(runs, now, cfg) {
  const live = runs.filter((r) => !r.ended), last = Math.max(0, ...runs.map((r) => Date.parse(r.at)));
  if (live.length >= cfg.sessions) return { ok: false, why: `${live.length} of ${cfg.sessions} data sessions are running` };
  if (runs.filter((r) => now - Date.parse(r.at) < 864e5).length >= cfg.perDay) return { ok: false, why: `${cfg.perDay} data sessions have started in the last 24 hours, which is the limit` };
  if (now - last < cfg.gapMinutes * MIN) return { ok: false, why: "a data session started a few minutes ago" };
  // Two in a row that ended almost at once: a usage limit, or something broken. Starting more only burns starts.
  const ended = runs.filter((r) => r.ended).sort((a, b) => Date.parse(a.ended) - Date.parse(b.ended)).slice(-2);
  if (ended.length === 2 && ended.every((r) => Date.parse(r.ended) - Date.parse(r.at) < cfg.shortMinutes * MIN) && now - Date.parse(ended[1].ended) < cfg.restMinutes * MIN) return { ok: false, resting: true, why: `the last two data sessions ended within ${cfg.shortMinutes} minutes; the next waits ${cfg.restMinutes} minutes` };
  return { ok: true, why: "" };
}
/** What to do with the open records pull request. */
export function shipStep(pr) {
  if (pr.state === "MERGED") return "merged";
  if (pr.state !== "OPEN") return "stuck: it was closed without merging";
  if (!recordsOnly(pr.files)) return "stuck: it touches more than the team's records";
  if (pr.mergeable === "CONFLICTING") return "stuck: it conflicts with main";
  if (pr.checks.some((c) => ["fail", "cancel"].includes(c))) return "stuck: a check failed";
  return pr.mergeable === "MERGEABLE" && pr.checks.includes("pass") && pr.checks.every((c) => ["pass", "skipping"].includes(c)) ? "merge" : "wait";
}

export const PROMPT = `Run one full rhythm of the data team, then end this session: three fill batches, one verify batch, one proofread batch and one rules audit, as your instructions describe. You were started by the agent team's manager; nobody is at the keyboard, so never stop to ask.

- Work in the folder you started in. It is already the data team's own checkout: do not enter or create a worktree, and do not commit, push or open a pull request. A script sends the records to main.
- Another data session may be running beside you, in this same folder. The commands take turns by themselves: one that says it is waiting for the other session or for the database gate is working, so run it in the background and let it finish. Only work on batches YOU planned; leave every other batch alone.
- YOU ARE THE LAST READER. Before a batch is applied, read its whole preview and the reading sheet it names (every value to be written, beside its quotes), in parts if it is long. Hold back (the data-team hold command) anything the quotes do not clearly show for this climb, that contradicts the rest of the page, or that a climber could be hurt by if it were wrong; then preview again. A clean preview means only that the scripts found nothing. Never apply a batch whose preview you have not read. What passes may be applied: the owner approves those writes in advance.
- WHAT THIS READING HAS CAUGHT BEFORE. Hold the value when you are in doubt about any of these:
  1. A walk-in over closed or private ground (along railroad tracks, say), even when a page says people do it.
  2. A hazard, fixed gear or a walk-in resting on a page nobody could open.
  3. Rope length and rappels: 60 m against 70 m. Compare it with the pitch or rappel length. Rappels describe ONE rope.
  4. Bolt counts one apart, and fixed gear that may have changed since the page was written.
  5. First ascents: two spellings, two different parties, or a first free ascent given as the first ascent.
  6. A length that looks disputed but is feet against metres.
  7. Text in the wrong section: descent or driving directions inside the approach or overview, a pitch list in a description.
  8. Wording that names a source or talks about the research ("one source says").
  9. A figure that disagrees with what the climb's or area's page already says (a 45 minute walk-in beside an approach that adds up to 65).
  10. A preview or reading sheet older than the batch's last step: preview again first.
- If the database gate reports slow reads, or two batches in a row fail, stop and end the session with the reason.
- End with your five-line report for each batch.`;

/** One pass. `state` is the manager's own saved state; what is remembered here lives under state.dataTeam. */
export function dataTeamPass({ cfg, state, saveState, sessions, boxOk, paused, dry, log, repo, ghRepo, now = Date.now() }) {
  const dt = (state.dataTeam = state.dataTeam || { runs: [], ship: null, shippedAt: 0 });
  const run = (cmd, a, o = {}) => execFileSync(cmd, a, { encoding: "utf8", timeout: 120000, stdio: ["ignore", "pipe", "pipe"], ...o }).trim();
  const git = (...a) => run("git", a, { cwd: HOME_WT });
  const why = (e) => String((e && (e.stderr || e.message)) || e).trim().split("\n").pop().slice(0, 240);
  const jobOf = (id) => { try { return JSON.parse(fs.readFileSync(path.join(os.homedir(), ".claude", "jobs", id, "state.json"), "utf8")); } catch { return null; } };
  let problem = null;

  if (sessions) for (const r of dt.runs.filter((x) => !x.ended)) {
    if (!atWork(r, sessions.find((s) => s.id === r.session), jobOf(r.session), now, cfg)) { r.ended = new Date(now).toISOString(); log("  a data session finished (" + r.session + ")"); }
  }
  dt.runs = dt.runs.filter((r) => !r.ended || now - Date.parse(r.at) < 7 * 864e5);

  if (!dry) { try { problem = ship(); } catch (e) { problem = "the data team's records could not be sent to main: " + why(e); } }
  if (problem) log("  data team:", problem);

  const go = mayStart(dt.runs, now, cfg);
  if (go.resting) problem = problem || go.why;
  if (paused || !cfg.enabled) log("  data team: no new session (" + (paused ? "the team is paused" : "switched off") + ")");
  else if (!sessions) log("  data team: `claude agents` did not answer, so nothing is started");
  else if (!go.ok) log("  data team:", go.why);
  else if (dry) log("  would start a data session");
  else {
    const box = boxOk("data");
    if (!box.ok) log("  data team: this Mac is too busy to start a session now (" + box.why + ")");
    else {
      try {
        checkout();
        const out = run("claude", ["--bg", "-n", "data team: batches", "--agent", "data-manager", "--model", cfg.model, "--effort", cfg.effort, "--permission-mode", "auto", "--disallowed-tools", "AskUserQuestion,EnterPlanMode,ExitPlanMode,EnterWorktree", "--", PROMPT], { cwd: HOME_WT });
        const id = (out.match(/\b[0-9a-f]{8}\b/) || [])[0];
        if (!id) throw new Error(out || "claude did not answer");
        dt.runs.push({ at: new Date(now).toISOString(), session: id });
        log("  started a data session (" + id + "), " + dt.runs.filter((r) => !r.ended).length + " of " + cfg.sessions);
      } catch (e) { problem = "a data session could not be started: " + why(e); log("  data team:", problem); }
    }
  }
  saveState();
  return problem;

  // The checkout the sessions share: made once, with the credentials and packages linked in, never copied.
  function checkout() {
    if (!fs.existsSync(HOME_WT)) run("git", ["worktree", "add", "-q", "-B", BRANCH, HOME_WT, "origin/main"], { cwd: repo });
    for (const f of [".env", ".env.local", "node_modules", "supabase/.temp"]) {
      const to = path.join(HOME_WT, f);
      if (!fs.existsSync(to) && fs.existsSync(path.join(repo, f))) { fs.rmSync(to, { force: true }); fs.symlinkSync(path.join(repo, f), to); }
    }
  }
  function commit() {
    git("add", "-A", "--", ...RECORDS.filter((r) => fs.existsSync(path.join(HOME_WT, r))));
    if (!git("diff", "--cached", "--name-only")) return false;
    git("commit", "-q", "-m", "Data team: records of the latest batches\n\nThe data is already live; these are the research log, scoreboard, queue and undo files.");
    return true;
  }
  // Holding both locks, no script is half way through a write and none is running code that is about to change.
  function locked(fn) {
    if (!tryLock("database")) return null;
    try { if (!tryLock("files")) return null; try { return fn(); } finally { unlock("files"); } } finally { unlock("database"); }
  }
  // Put this checkout's unshipped commits on top of main. `from` = the last commit main already has (squashed).
  function ontoMain(from) {
    commit();
    try { git("rebase", "-q", "--onto", "origin/main", from, BRANCH); } catch (e) { try { git("rebase", "--abort"); } catch { /* it had not begun */ } throw e; }
  }
  function ship() {
    if (!fs.existsSync(HOME_WT)) return null;
    if (dt.ship) {
      const v = JSON.parse(run("gh", ["pr", "view", String(dt.ship.pr), "--repo", ghRepo, "--json", "state,mergeable,files,headRefOid"], { cwd: HOME_WT }));
      let checks = [];
      try { checks = JSON.parse(run("gh", ["pr", "checks", String(dt.ship.pr), "--repo", ghRepo, "--json", "bucket"], { cwd: HOME_WT })).map((c) => c.bucket); }
      catch (e) { try { checks = JSON.parse(e.stdout).map((c) => c.bucket); } catch { /* none reported yet: wait */ } }   // gh exits non-zero while one is pending or red, and still prints the list
      const step = shipStep({ state: v.state, mergeable: v.mergeable, files: v.files.map((f) => f.path), checks });
      if (step === "merge") {
        run("gh", ["pr", "merge", String(dt.ship.pr), "--repo", ghRepo, "--squash", "--match-head-commit", v.headRefOid], { cwd: HOME_WT });
        log("  data team: records merged (#" + dt.ship.pr + ")");
      } else if (step === "merged") {
        locked(() => { git("fetch", "-q", "origin", "main"); ontoMain(dt.ship.sha); dt.ship = null; saveState(); return true; });
      } else if (step !== "wait") return "its records pull request #" + dt.ship.pr + " needs a hand (" + step.replace(/^stuck: /, "") + ")";
      return null;
    }
    if (now - (dt.shippedAt || 0) < cfg.shipEveryHours * 3600e3) return null;
    return locked(() => {
      git("fetch", "-q", "origin", "main");
      ontoMain(git("merge-base", "HEAD", "origin/main"));   // brings the checkout up to the merged code as well
      dt.shippedAt = now;
      const files = git("diff", "--name-only", "origin/main", "HEAD").split("\n").filter(Boolean);
      if (!files.length) return null;
      if (!recordsOnly(files)) return "its checkout has a commit outside its records; nothing was sent";
      const head = "data-team-records-" + new Date(now).toISOString().slice(0, 16).replace(/\D/g, ""), sha = git("rev-parse", "HEAD");
      git("push", "-q", "origin", "HEAD:refs/heads/" + head);
      const url = run("gh", ["pr", "create", "--repo", ghRepo, "--base", "main", "--head", head, "--title", "Data team: records of the latest batches", "--body", "Research log, scoreboard, queue and undo files from the data team's own sessions. The climb data is already live. Merged by the manager when every check is green."], { cwd: HOME_WT });
      dt.ship = { pr: Number(url.match(/\/pull\/(\d+)/)[1]), sha };
      saveState();
      log("  data team: records sent (#" + dt.ship.pr + ")");
      return null;
    });
  }
}
