// Keeps CURRENT_STATE.md short: moves every "Recent changes" entry past the newest KEEP to the top of the archive.
//
// CURRENT_STATE.md is read at the start of most sessions, and its own rule is "about 15 entries". Nothing did the
// moving, so by 2026-12-26 the list held 220 entries (122 KB), most of the file. This is the move, as one command:
//
//   npm run docs:archive-changes            # move what is past the newest 15
//   npm run docs:archive-changes -- --dry   # say how many would move, write nothing
//
// An entry is one line starting "- " between the "## Recent changes" heading and the next "## " heading. Entries
// keep their order (newest first) and their text; they land above the archive's first entry.
import fs from "node:fs";

const KEEP = 15;
const STATE = "CURRENT_STATE.md";
const ARCHIVE = "docs/archive/recent-changes-2026.md";
const dry = process.argv.includes("--dry");

const state = fs.readFileSync(STATE, "utf8").split("\n");
const start = state.indexOf("## Recent changes");
const end = state.findIndex((line, n) => n > start && line.startsWith("## "));
if (start < 0 || end < 0) {
  console.error(`docs:archive-changes: no "## Recent changes" section followed by another heading in ${STATE}.`);
  process.exit(1);
}

const entries = state.slice(start + 1, end).filter((line) => line.startsWith("- "));
const moving = entries.slice(KEEP);
if (!moving.length) {
  console.log(`docs:archive-changes: ${entries.length} entries, nothing past the newest ${KEEP}.`);
  process.exit(0);
}
if (dry) {
  console.log(`docs:archive-changes: ${moving.length} of ${entries.length} entries would move to ${ARCHIVE}.`);
  process.exit(0);
}

const archive = fs.readFileSync(ARCHIVE, "utf8").split("\n");
const firstEntry = archive.findIndex((line) => line.startsWith("- "));
if (firstEntry < 0) {
  console.error(`docs:archive-changes: ${ARCHIVE} has no entry to put these above.`);
  process.exit(1);
}
archive.splice(firstEntry, 0, ...moving);
state.splice(start + 1, end - start - 1, ...entries.slice(0, KEEP), "");

fs.writeFileSync(ARCHIVE, archive.join("\n"));
fs.writeFileSync(STATE, state.join("\n"));
console.log(`docs:archive-changes: moved ${moving.length} entries to ${ARCHIVE}; ${KEEP} stay in ${STATE}.`);
