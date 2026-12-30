#!/usr/bin/env node
// check:notif-targets — every notification the app can raise opens something, and every list opens it the same way.
//
// WHY THIS EXISTS (owner, 2026-12-24: "I got a notification ... when I clicked on it wouldn't allow me to"). Three lists
// (the bell, Home, the desktop rail) each decided for themselves where a row goes, from hand-kept lists of fields. A kind
// added later was simply absent from one of them: "Did you climb it?" was a dead row in the bell, a reply opened its
// author's profile instead of the thread, a crew invite opened the inviter instead of Requests.
//
// It reads the ROWS out of App's syntax tree (every object literal with a string `id`, `text` and `read`), so a kind added
// tomorrow is checked without anyone registering it, and runs the real notifTarget over each one's fields.
// WHAT IT CANNOT SEE: whether the screen that opens has anything on it (that needs an account: check:trip-reports covers the
// trip recap's rule in the database), or a row whose id is not a string
// written there (the fire alerts take theirs from lib/fire.js; they carry `route`).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as babelParse } from "@babel/parser";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let failures = 0, ran = 0;
const ok = (c, m) => { ran++; if (c) console.log("  ok    " + m); else { failures++; console.log("  FAIL  " + m); } };
const dead = (m) => { console.error("check:notif-targets FAILED — " + m + ". Nothing below was checked."); process.exit(1); };
const parse = (src) => babelParse(src, { sourceType: "module", plugins: ["jsx"] }).program;
const walk = (node, fn) => {
  if (!node || typeof node.type !== "string") return;
  fn(node);
  for (const k in node) { const v = node[k]; if (Array.isArray(v)) v.forEach((x) => x && walk(x, fn)); else if (v && typeof v.type === "string") walk(v, fn); }
};

const core = read("ClimbMatchCore.jsx"), app = read("ClimbMatch.jsx");
const appTree = parse(app);
let ruleSrc = null;
walk(parse(core), (n) => { if (n.type === "FunctionDeclaration" && n.id?.name === "notifTarget") ruleSrc = core.slice(n.start, n.end); });
if (!ruleSrc) dead("notifTarget is not a function in ClimbMatchCore.jsx any more");
const notifTarget = new Function(ruleSrc + "\nreturn notifTarget;")();

const leading = (v) => { while (v?.type === "BinaryExpression") v = v.left; return v?.type === "StringLiteral" ? v.value : null; };
const rows = new Map();
const handlers = {};
walk(appTree, (n) => {
  if (n.type === "VariableDeclarator" && ["goSpecial", "openNotif", "tapNotif"].includes(n.id?.name)) handlers[n.id.name] = app.slice(n.start, n.end);
  if (n.type !== "ObjectExpression") return;
  const props = {};
  n.properties.forEach((p) => { if (p.type === "ObjectProperty" && !p.computed) props[p.key.name ?? p.key.value] = p.value; });
  const id = leading(props.id);
  if (!id || !props.text || !props.read) return;
  const row = {};
  for (const k in props) row[k] = /^(String|Numeric|Boolean)Literal$/.test(props[k].type) ? props[k].value : "x";
  if (!rows.has(id)) rows.set(id, []);
  rows.get(id).push(row);
});
if (rows.size < 25) dead(`found only ${rows.size} kinds of notification in ClimbMatch.jsx, expected at least 25`);
for (const h of ["goSpecial", "openNotif", "tapNotif"]) if (!handlers[h]) dead(`${h} is not in ClimbMatch.jsx`);

console.log(`\ncheck:notif-targets — 1. every kind has somewhere to go (${rows.size} kinds)`);
// Answered or read in place, on purpose. ltag_: LogTagRow draws its own two answers. gdecl_: a message, nothing to open.
const IN_PLACE = { ltag_: "answered on the row itself", kud_: "your own receipt, never listed signed in (App keeps profile_setup alone)", gdecl_: "a plain message; the tap opens its full text" };
for (const [id, list] of rows) for (const row of list) {
  const t = notifTarget(row);
  if (IN_PLACE[id]) { ok(true, `${id} ${IN_PLACE[id]}`); continue; }
  ok(!!t, `${id} ${t ? (t.kind === "profile" ? "opens the climber" : "opens its screen") : "goes NOWHERE: the tap would do nothing. Give notifTarget a field for it"}`);
  if (t && t.kind === "profile") ok(!Object.keys(row).some((k) => !["id", "icon", "text", "sub", "read", "cat", "climberId", "act", /* when it happened, or is due: not a destination */ "ts", "due"].includes(k)), `${id} carries no other destination that the profile would hide`);
}

// One branch builds a row for seven kinds of crew notice, and they do not all open the same screen: run it. A merge once
// dropped `view` here and the reminder opened Mine, where an unanswered invite has no card (#4765).
let crewSrc = null;
walk(appTree, (n) => { if (n.type === "IfStatement" && app.slice(n.test.start, n.test.end) === "/^crew_/.test(n.kind)") crewSrc = app.slice(n.start, n.end); });
if (!crewSrc) dead("the crew_ branch of _noticeNotifs is not in ClimbMatch.jsx");
const crewRow = new Function("n", "shortDate", crewSrc);
for (const [kind, want] of [["crew_reminder", "requests"], ["crew_request_declined", "find"], ["crew_full", "find"], ["crew_filled", "card"], ["crew_joined", "card"], ["crew_invite_declined", "card"], ["crew_member_left", "card"], ["crew_removed", "mine"], ["crew_disbanded", "mine"]]) {
  const link = kind === "crew_removed" ? null : kind === "crew_disbanded" ? { date: "2026-01-02" } : { crew: "1" };
  const t = notifTarget(crewRow({ id: 1, kind, link, title: "t", body: "b" }, String)), to = (t && t.to) || {};
  const got = to.crew ? "card" : to.tab === "discover" ? "find" : to.tab === "crew" ? (to.view === "requests" ? "requests" : "mine") : "nowhere";
  ok(got === want, `${kind} opens ${got}${got === want ? "" : ", want " + want}`);
}

console.log("\n2. every field the rule sends somewhere is handled by the opener");
const fields = [...new Set([...ruleSrc.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\bn\.(\w+)/g)].map((m) => m[1]))].filter((f) => !["climberId", "goto"].includes(f));
if (fields.length < 15) dead(`read only ${fields.length} fields out of notifTarget`);
const opener = handlers.goSpecial + handlers.openNotif;
for (const f of fields) ok(new RegExp(`\\b[no]\\.${f}\\b`).test(opener), `\`${f}\` is acted on`);
ok(new RegExp(`import \\{[^}]*\\bnotifTarget\\b[^}]*\\} from "\\./ClimbMatchCore\\.jsx"`).test(app), "App imports notifTarget (without it every tap throws)");
ok(/showToast\(/.test(handlers.openNotif), "a place that cannot be opened says so");

console.log("\n3. the bell, Home and the rail all use that opener");
const panel = read("lib/NotifPanel.jsx"), home = read("src/components/TodayTab.tsx"), rail = read("lib/DesktopShell.jsx");
ok(/<NotifPanel[^]*?onOpen=\{openNotif\}/.test(app) && /onOpen\(n,/.test(panel), "the bell");
ok(/tapNotif=\{tapNotif\}/.test(app) && /tapNotif\(n\)/.test(home), "Home");
ok(/onOpenAlert=\{tapNotif\}/.test(app) && /onOpenAlert\(n\)/.test(rail), "the desktop rail");
ok(!/goSpecial|setRecapId/.test(home + panel + rail), "none of them keeps a chain of its own");

if (failures) { console.error(`\ncheck:notif-targets FAILED — ${failures} of ${ran}.`); process.exit(1); }
console.log(`\ncheck:notif-targets: ok — ${ran} assertion(s).`);
