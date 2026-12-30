// check:save-helper — one way to save, and one way to say a save failed.
// 1) lib/save.js saveChange(): every way a write can fail undoes the change and says so once; a stored write undoes nothing.
// 2) In ClimbMatch.jsx, the crew, friend-request and chat writes are only ever made from a save({ send }).
// 3) The failure messages still written by hand there (a .catch, or then's second function, that toasts) only go DOWN.
import fs from "fs";
import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
import { saveChange, refusalText, saveFailedText } from "../lib/save.js";
const traverse = _traverse.default || _traverse;

let bad = 0;
const fail = (m) => { bad++; console.error("FAIL: " + m); };
const eq = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fail(what + "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want)); };

async function run(o) {
  const log = [];
  const r = await saveChange({ apply: () => log.push("apply"), undo: () => log.push("undo"), couldnt: "leave that crew", ...o }, (t) => log.push(t));
  return { ok: r.ok, log };
}
const pg = (code, message) => Object.assign(new Error(message), { name: "PostgrestError", code });
const TRY = "Couldn’t leave that crew — try again.";
const CASES = [
  ["stored", { send: async () => 7, done: (d) => "Saved " + d }, true, ["apply", "Saved 7"]],
  ["stored, nothing to say", { send: async () => undefined }, true, ["apply"]],
  ["rejected", { send: () => Promise.reject(pg("57014", "canceling statement due to statement timeout")), done: "Saved" }, false, ["apply", "undo", TRY]],
  ["thrown before it was sent", { send: () => { throw new TypeError("x is undefined"); }, done: "Saved" }, false, ["apply", "undo", TRY]],
  ["a returned error", { send: async () => ({ data: null, error: pg("42501", "new row violates row-level security policy") }), done: "Saved" }, false, ["apply", "undo", TRY]],
  ["no signal", { send: () => Promise.reject(pg("", "TypeError: Failed to fetch")) }, false, ["apply", "undo", "Couldn’t leave that crew — check your connection and try again."]],
  ["the database's reason", { send: () => Promise.reject(pg("P0001", "this crew is full")) }, false, ["apply", "undo", "Couldn’t leave that crew. This crew is full."]],
  ["our own reason", { send: () => { throw new Error("That didn’t save — only the crew’s organizer can disband it."); } }, false, ["apply", "undo", "Couldn’t leave that crew. Only the crew’s organizer can disband it."]],
  ["a better sentence", { send: () => Promise.reject(pg("23505", "duplicate key value violates unique constraint")), say: () => "They’re already in." }, false, ["apply", "undo", "They’re already in."]],
  ["handled by the caller", { send: () => Promise.reject(new Error("x")), say: () => false }, false, ["apply", "undo"]],
];
for (const [name, o, ok, log] of CASES) eq(await run(o), { ok, log }, name);
eq(refusalText(pg("23505", "duplicate key value")), null, "a constraint's wording is not shown");
eq(saveFailedText("save that", null), "Couldn’t save that — try again.", "a failure with no error object");
{ // a bug after the write landed is reported, and does not undo a stored change
  const log = [];
  const threw = await saveChange({ send: async () => 1, undo: () => log.push("undo"), couldnt: "x", done: () => { throw new Error("bug"); } }, (t) => log.push(t)).then(() => false, () => true);
  eq({ threw, log }, { threw: true, log: [] }, "a bug in done() was read as a failed save");
}

const MUST = ["createCrew", "dbAddCrewMember", "removeCrewMember", "updateCrewMemberStatus", "deleteCrewRow", "updateCrewRow", "ackCrewDay", "unackCrewDay", "rankCrewDay", "proposeCrewDay", "unproposeCrewDay", "setMyFloatFiling", "setPastCrewState", "markCrewSafetyReady", "handOverCrew", "withdrawCrewInvite", "withdrawCrewJoinRequest", "voteRemoveCrewMember", "unvoteRemoveCrewMember", "shareCrewItinerary", "saveItineraryRow", "sendCrewMessage", "sendDirectMessage", "sendConnectionRequest", "respondToConnection", "withdrawConnectionRequest"];
// 4) Edit profile's Save closes the editor on the tap, so the words are the only sign it worked: it says it is saving,
//    then that it saved, and signed out it says where the edit went. It said nothing on success until 2026-12-24.
const EDIT_SAYS = { "Saving your profile…": "nothing says the profile is saving", "Profile saved": "a profile that saved says nothing", "Profile updated on this device — sign in to keep it": "a signed-out edit does not say it stays on this device" };
let saveEditSeen = 0;
const BY_HAND_MAX = 17;
const APP_HOOKS = ["lib/useOfflineStates.js", "lib/useRouteRatings.js", "lib/useCommentThreads.js", "lib/useMyItineraries.js", "lib/usePushPermission.js", "lib/usePolicyPrompt.js", "lib/useFriends.js", "lib/useCrewDays.js", "lib/useCrewMembers.js", "lib/useCrewUpdates.js", "lib/useGroupMembership.js", "lib/useChatSending.js", "lib/useCrewJoinRequest.js", "lib/useGroupPostActions.js", "lib/useGroupEventActions.js", "lib/useGroupFormActions.js", "lib/useStartCrew.js"];
const src = fs.readFileSync("ClimbMatch.jsx", "utf8");
const seen = new Map(MUST.map((n) => [n, 0]));
const byHand = [];
traverse(parse(src, { sourceType: "module", plugins: ["jsx"] }), {
  VariableDeclarator(p) {
    if (p.node.id.name !== "saveEdit" || !p.node.init) return;
    saveEditSeen++;
    const said = new Set();
    p.traverse({ CallExpression(q) {
      if (q.node.callee.name === "showToast") q.get("arguments.0").traverse({ StringLiteral(l) { said.add(l.node.value); } });
      if (q.node.callee.name === "showToast" && q.node.arguments[0].type === "StringLiteral") said.add(q.node.arguments[0].value);
    } });
    for (const [words, why] of Object.entries(EDIT_SAYS)) if (!said.has(words)) fail("ClimbMatch.jsx:" + p.node.loc.start.line + " saveEdit never shows “" + words + "”: " + why);
  },
  CallExpression(p) {
    const c = p.node.callee;
    if (c.type === "Identifier" && seen.has(c.name)) {
      seen.set(c.name, seen.get(c.name) + 1);
      const inSend = p.findParent((q) => (q.isObjectProperty() || q.isObjectMethod()) && q.node.key.name === "send" && q.parentPath.parentPath.isCallExpression() && q.parentPath.parentPath.node.callee.name === "save");
      if (!inSend) fail("ClimbMatch.jsx:" + p.node.loc.start.line + " calls " + c.name + "() outside save({ send }) — a failure there is handled by hand again");
    }
    if (c.type === "MemberExpression" && (c.property.name === "catch" || c.property.name === "then")) {
      const h = p.node.arguments[c.property.name === "catch" ? 0 : 1];
      if (h && /showToast\(/.test(src.slice(h.start, h.end))) byHand.push(p.node.loc.start.line);
    }
  },
});
// State and handlers that left App for a hook of their own are still App's writes: count their hand-written failure
// messages too (the two state-download toasts moved to lib/useOfflineStates.js on 2026-12-26 and the count fell to 15
// with nothing fixed).
for (const f of APP_HOOKS) {
  const t = fs.readFileSync(f, "utf8");
  traverse(parse(t, { sourceType: "module", plugins: ["jsx"] }), { CallExpression(p) {
    const c = p.node.callee;
    // A MUST write that moved with its handler (saveItineraryRow, 2026-12-26) is held to the same rule in the hook.
    if (c.type === "Identifier" && seen.has(c.name)) {
      seen.set(c.name, seen.get(c.name) + 1);
      const inSend = p.findParent((q) => (q.isObjectProperty() || q.isObjectMethod()) && q.node.key.name === "send" && q.parentPath.parentPath.isCallExpression() && q.parentPath.parentPath.node.callee.name === "save");
      if (!inSend) fail(f + ":" + p.node.loc.start.line + " calls " + c.name + "() outside save({ send }) — a failure there is handled by hand again");
    }
    if (c.type !== "MemberExpression" || (c.property.name !== "catch" && c.property.name !== "then")) return;
    const h = p.node.arguments[c.property.name === "catch" ? 0 : 1];
    if (h && /showToast\(/.test(t.slice(h.start, h.end))) byHand.push(f + ":" + p.node.loc.start.line);
  } });
}
for (const [n, k] of seen) if (!k) fail(n + "() is not called in ClimbMatch.jsx or a hook in APP_HOOKS any more: take it off MUST, or follow it to where it went");
if (byHand.length > BY_HAND_MAX) fail(byHand.length + " failure messages are written by hand in ClimbMatch.jsx (at most " + BY_HAND_MAX + "). Use save({ send, undo, couldnt }) from lib/save.js. Lines: " + byHand.join(", "));
if (saveEditSeen !== 1) fail("found " + saveEditSeen + " saveEdit in ClimbMatch.jsx, expected 1: if it moved, follow it");
if (bad) process.exit(1);
console.log("save-helper OK: " + (CASES.length + 3) + " behaviours, " + MUST.length + " writes only through save(), " + byHand.length + " failure messages still by hand");
