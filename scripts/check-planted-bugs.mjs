#!/usr/bin/env node
// check:planted-bugs — does the safety net under the planted-bug suites really put the source back?
//
// Every suite in scripts/oneoff/inject-* edits a real source file and relies on scripts/lib/planted-bugs.mjs to undo
// it however the run ends. A net nobody has fallen into proves nothing, so this drops five small suites into it, in a
// throwaway checkout of its own: one that throws, one stopped politely, one killed outright (put back by the next
// suite to start), one killed over a file somebody then edited (which must be left alone), and two at once.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const T = fs.mkdtempSync(path.join(os.tmpdir(), "cm-planted-"));
const at = (...p) => path.join(T, ...p);
let bad = 0;
const ok = (what, good, why = "") => { console.log((good ? "  ok    " : "  FAIL  ") + what + (good ? "" : "  " + why)); if (!good) bad++; };

fs.mkdirSync(at("scripts", "lib"), { recursive: true });
fs.mkdirSync(at("scripts", "oneoff"), { recursive: true });
fs.mkdirSync(at(".git"));
fs.copyFileSync(path.join(HERE, "lib", "planted-bugs.mjs"), at("scripts", "lib", "planted-bugs.mjs"));
const SRC = at("app.jsx"), CLEAN = "const right = 1;\n";
const reset = () => fs.writeFileSync(SRC, CLEAN);
const now = () => fs.readFileSync(SRC, "utf8");
const suite = (name, body) => {
  const f = at("scripts", "oneoff", `inject-${name}.mjs`);
  fs.writeFileSync(f, `import "../lib/planted-bugs.mjs";\nimport { writeFileSync } from "node:fs";\nwriteFileSync("app.jsx", "const wrong = 1;\\n");\n${body}\n`);
  return f;
};
const run = (f) => spawnSync("node", [f], { cwd: T, encoding: "utf8", timeout: 30000 });
const HANG = 'console.log("planted"); setInterval(() => {}, 1000);';
const start = (f) => new Promise((res, rej) => {
  const p = spawn("node", [f], { cwd: T });
  const t = setTimeout(() => { p.kill("SIGKILL"); rej(new Error("the suite never planted anything")); }, 30000);
  p.stdout.on("data", () => { clearTimeout(t); res(p); });
});
const stop = (p, sig) => new Promise((res) => { p.on("exit", res); p.kill(sig); });
const journals = () => (fs.existsSync(at(".git", "planted-bugs")) ? fs.readdirSync(at(".git", "planted-bugs")).length : 0);

try {
  reset();
  const planted = run(suite("sees", 'import fs from "node:fs"; if (!fs.readFileSync("app.jsx", "utf8").includes("wrong")) process.exit(9);'));
  ok("the planted text is in the file while the suite runs", planted.status === 0, "exit " + planted.status + " " + planted.stderr);
  ok("a suite that forgets to put the file back has it put back", now() === CLEAN && journals() === 0);

  reset(); run(suite("throws", 'throw new Error("x");'));
  ok("a suite that throws has the file put back", now() === CLEAN);

  reset(); await stop(await start(suite("polite", HANG)), "SIGTERM");
  ok("a suite stopped politely has the file put back", now() === CLEAN);

  reset(); await stop(await start(suite("killed", HANG)), "SIGKILL");
  ok("(a kill really does leave the bug behind)", now().includes("wrong"));
  const next = run(suite("next", "process.exit(0);"));
  ok("the next suite puts a killed suite's file back, and says so", now() === CLEAN && /inject-killed\.mjs was killed/.test(next.stderr), next.stderr);

  reset(); await stop(await start(suite("killed", HANG)), "SIGKILL");
  fs.writeFileSync(SRC, "const mine = 2;\n");
  const r = spawnSync("node", [at("scripts", "lib", "planted-bugs.mjs"), "--restore"], { cwd: T, encoding: "utf8" });
  ok("a file edited since the kill is left alone, and the command fails naming it", now() === "const mine = 2;\n" && r.status === 1 && /has changed since/.test(r.stdout), r.stdout);
  fs.rmSync(at(".git", "planted-bugs"), { recursive: true });

  reset(); const live = await start(suite("live", HANG));
  const second = run(suite("second", "process.exit(0);"));
  ok("a second suite in the same checkout is refused", second.status === 1 && /REFUSED/.test(second.stderr), second.stderr);
  await stop(live, "SIGTERM");
  ok("and the first one's file is still put back", now() === CLEAN);
} catch (e) { ok("the net could be exercised at all", false, e.message); }
finally { fs.rmSync(T, { recursive: true, force: true }); }

console.log(bad ? `\ncheck:planted-bugs: ${bad} FAILURE(S)` : "\ncheck:planted-bugs: ok — a planted bug is taken out again however its suite ends.");
process.exit(bad ? 1 : 0);
