#!/usr/bin/env node
// Runs the Capacitor CLI (`npm run build:native`, `npm run ios:open`; docs/native-ios.md).
//
// Capacitor 8's CLI refuses to start on Node below 22, and this Mac runs Node 20 while CI runs 22.
// Rather than make everyone switch Node to sync the iOS project, this runs the CLI under the current
// Node when it is new enough, and otherwise under a Node 22 fetched by npx for the one command.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { NPX, NPX_PRE } from "./lib/npx.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(ROOT, "node_modules", "@capacitor", "cli", "bin", "capacitor");
const args = process.argv.slice(2);
const major = Number(process.versions.node.split(".")[0]);

const run = major >= 22
  ? spawnSync(process.execPath, [cli, ...args], { stdio: "inherit", cwd: ROOT })
  : spawnSync(NPX, [...NPX_PRE, "-y", "-p", "node@22", "--", "node", cli, ...args], { stdio: "inherit", cwd: ROOT });

if (run.error) { console.error("cap: could not start the Capacitor CLI: " + run.error.message); process.exit(1); }
process.exit(run.status ?? 1);
