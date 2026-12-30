#!/usr/bin/env node
// check:system-map — the Review desk's System map covers EVERYTHING in the app, and the agent team's rules hold.
//
// Two checks in one guard, because the build's runner starts each guard with no arguments:
//   1. scripts/build-system-map.mjs --check: every table, file store, background function, database schedule,
//      workflow, outside host, tab and route tab is on a part; nothing on the map names a thing that is gone; and
//      no screen reads the database around the app code.
//   2. scripts/system-watch.mjs --selftest: the manager's decision rules on made-up inputs (what waits for the
//      owner, when a device report is believed, which part is the root of a failure). No database, no network.
// Notes: docs/guards/infrastructure.md. Fix a failure of 1 by filing the new thing under a part in
// lib/system-map-parts.mjs (`npm run system:map` prints the map as it stands).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
let bad = 0;
for (const [file, flag] of [["build-system-map.mjs", "--check"], ["system-watch.mjs", "--selftest"]]) {
  const r = spawnSync(process.execPath, [path.join(HERE, file), flag], { encoding: "utf8", cwd: path.resolve(HERE, "..") });
  const out = ((r.stdout || "") + (r.stderr || "")).trim();
  if (r.status !== 0) { bad++; console.error(out || `${file} ${flag} could not run (${r.error ? r.error.message : "signal " + r.signal})`); }
  else console.log(out.split("\n").slice(-1)[0]);
}
if (bad) { console.error(`\ncheck:system-map FAILED — ${bad} of 2 parts above.`); process.exit(1); }
