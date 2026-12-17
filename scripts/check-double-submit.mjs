// check:double-submit — a button tapped twice must write once.
// 1) lib/inflight.js `once` coalesces identical in-flight calls, never distinct ones, and clears when settled.
// 2) Every non-idempotent insert the app exports from lib/db.js is wrapped by `once` there (a plain re-export would let a double tap file two rows).
import fs from "fs";
import { once } from "../lib/inflight.js";
let bad = 0; const fail = m => { bad++; console.error("FAIL: " + m); };
let calls = 0; const w = once("t", async x => { calls++; await new Promise(r => setTimeout(r, 20)); return { x }; });
const [a, b] = [w(1), w(1)]; const c = w(2);
if (a !== b) fail("identical in-flight calls were not coalesced");
if (a === c) fail("different arguments were coalesced");
await Promise.all([a, b, c]);
if (calls !== 2) fail("expected 2 underlying calls, got " + calls);
await w(1); if (calls !== 3) fail("a repeat after the write settled was swallowed");
const rej = once("r", async () => { throw new Error("x"); });
await rej().catch(() => {}); await rej().catch(() => {});
const db = fs.readFileSync("lib/db.js", "utf8");
const MUST = ["addComment","submitContribution","submitReport","createCrew","inviteToCrewByEmail","addCrewMember","createGroupRow","createGroupPost","createGroupEvents","inviteToGroup","createListRow","createClimbLog","importClimbLogs","sendCrewMessage","sendDirectMessage","giveVouch","sendConnectionRequest","giveKudosRow","fileAccessibilityReport","raiseDataRequest","fileGroupReport","reportPhoto","submitTripReport","replyToTripReport","submitRoutePairing"];
for (const n of MUST) if (!new RegExp("export const " + n + " = __once\\(\"" + n + "\"").test(db)) fail(n + " is not wrapped in once() in lib/db.js");
// no direct import of these from a db-*.js file in app code (it would bypass the wrapper)
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (["node_modules", ".git", "dist", "ios", ".claude", "scripts"].includes(f.name)) continue; const p = d + "/" + f.name; if (f.isDirectory()) walk(p); else if (/\.(jsx?|tsx?)$/.test(f.name) && !/lib\/db(-[a-z-]+)?\.js$/.test(p)) files.push(p); } })(".");
for (const p of files) { const s = fs.readFileSync(p, "utf8"); for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']*\/db-[a-z-]+(?:\.js)?["']/g)) for (const n of MUST) if (new RegExp("\\b" + n + "\\b").test(m[1])) fail(p + " imports " + n + " straight from a db-* file, bypassing once()"); }
if (bad) process.exit(1); console.log("double-submit OK: " + MUST.length + " writes wrapped");
