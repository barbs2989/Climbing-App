#!/usr/bin/env node
// check:float-plan-persistence — a float plan must not be thrown away when you look at another tab.
//
// FloatPlan holds eleven fields, and BOTH its render sites are conditional branches:
//
//   FloatPlans    {isOpen&&openSt?<FloatPlan/>:null}   (Crews › Float plans; the route page only links here)
//   SafetyTab     {view==="float"?<FloatPlan/>:<div>...}
//
// React discards the state of a branch it leaves, so tapping Plan to check the descent — the
// obvious thing to do while filling a float plan in — wiped route, partner, party size, vehicle,
// parking, depart, hard return, comms, emergency contact and notes. The copy invites
// exactly that workflow: "File a float plan below before you lose cell service."
//
// The fix lifts `form`/`saved`/`checkedIn` into an OPTIONAL `plan`/`onPlan` pair owned by the
// caller, with the internal state kept as the fallback so an un-migrated site still renders.
//
// WHY THIS IS A GATE RATHER THAN THE PROBE IT WAS BORN AS, and the reason is the design of the
// fix itself: THE FALLBACK MAKES THE REGRESSION SILENT. Drop `plan={...}` from a call site and
// FloatPlan quietly reverts to its own state — the component still renders, every render
// assertion below still passes, and the form starts being lost again with nothing on screen and
// nothing in CI to say so. A prop that is optional BY DESIGN cannot be caught by its absence.
//   - `check:dead-props` asks whether a component reads a prop it declares, and whether a call
//     site passes one nothing reads. Both directions are satisfied here: the prop IS read, and
//     when it stops being passed there is simply no call site left to complain about.
//   - `audit:silent-reverts` tracks named DEFINITIONS. Removing `plan={floatPlan}` from a JSX tag
//     removes no name, so it reports 0 — the gap its own closing caveat states.
//   - No browser guard reaches it: the route Safety tab needs a route opened AND a sub-tab
//     clicked, and the crew one needs a crew with the Float Plan view selected.
//
// AND IT HAS ALREADY BEEN INCOMPLETE ONCE. #1577 lifted the route tab; the crew SafetyTab call
// site "never opted in" and kept losing the form until #1581 — two PRs, the same day, the second
// titled "still lost eleven fields". A fix whose second half was missed on the first attempt, on
// a SAFETY record, verified only by a script in scripts/oneoff/ that nothing runs.
//
// Static — esbuild + renderToStaticMarkup + a source read, ~0.9s against check:policy-claims'
// 1.6s beside it — so it sits in `npm run build`.
//
// Fails CLOSED, and each way prints identically to a clean tree: a thin controlled render (every
// "must contain" assertion passes against markup that rendered nothing), a missing <FloatPlan>
// tag at either call site, a declaration that cannot be read back, and fewer than EXPECTED
// assertions run — a guard that quietly stops asking half its questions still exits 0.
//
// Injection-tested; the cases are named at the bottom of scripts/oneoff/inject-float-plan-cases.mjs.
import { build } from "esbuild";
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { readCoreSource, readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require_ = createRequire(import.meta.url);

const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { floatPlanState } from ${JSON.stringify(path.join(ROOT, "ClimbMatchCore.jsx"))};
import FloatPlan from ${JSON.stringify(path.join(ROOT, "src/components/FloatPlan.tsx"))};
export function render(props) {
  // FloatPlan reads the climber's saved emergency contact (0237) through React Query, which the app
  // always provides; the harness must too, or the render throws before any assertion runs.
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: new QueryClient() }, React.createElement(FloatPlan, props || {})));
}
export { floatPlanState };
`;

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-fp-")), "b.cjs");
await build({
  stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" },
  bundle: true, format: "cjs", platform: "node", jsx: "automatic",
  loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" },
  outfile: out, logLevel: "error",
});
const { render, floatPlanState } = require_(out);

let bad = 0, ran = 0;
const ok = (m) => { ran++; console.log("  ok    " + m); };
const fail = (m) => { ran++; console.log("  FAIL  " + m); bad++; };

/* Every assertion below is "this string IS present" or "this prop IS passed", so a guard that
   stops RUNNING half of them prints a shorter, entirely green list and exits 0. The floor is the
   count today; raise it when you add an assertion, and never lower it to make a run pass. */
const EXPECTED = 22;

// ---- 1. The shape is declared in ONE place.
const init = floatPlanState({ route: "North Ridge" });
const FIELDS = ["route", "partner", "party", "vehicle", "lot", "depart", "ret", "comms", "contact", "notes"];
const missing = FIELDS.filter((k) => !(k in (init.form || {})));
if (!missing.length) ok(`floatPlanState() declares all ${FIELDS.length} fields`);
else fail(`floatPlanState() is missing ${missing.join(", ")}`);
if (init.form.route === "North Ridge") ok("and it still applies `defaults`");
else fail("floatPlanState() dropped the defaults");
if (init.saved === false && init.checkedIn === false) ok("saved/checkedIn start false");
else fail("saved/checkedIn do not start false");

// ---- 2. THE CONTROLLED PATH: a plan handed in must render into the inputs. This is the state
// that used to be destroyed; if it does not reach the markup the lift has done nothing.
const TYPED = {
  form: { route: "North Ridge", partner: "Robin Belay", party: "2", vehicle: "grey Tacoma",
          lot: "Heliotrope Ridge TH", depart: "04:30", ret: "21:00",
          comms: "InReach, check in at the col", contact: "Sam 555-0100", notes: "crevasse rescue kit" },
  saved: false, checkedIn: false,
};
const controlled = render({ plan: TYPED, onPlan() {} });
if (controlled.length < 1200) fail(`the controlled render is only ${controlled.length} chars — nothing below is meaningful`);
else ok(`rendered (${controlled.length} chars)`);

const lost = Object.entries(TYPED.form).filter(([, v]) => !controlled.includes(v));
if (!lost.length) ok(`all ${FIELDS.length} handed-in values reach the form`);
else fail(`${lost.length} value(s) never reached the form: ${lost.map(([k]) => k).join(", ")}`);

// ---- 3. `saved` is read from the lifted state too, not from a dead local. Losing it re-presents
// a filled plan as unsaved.
const savedR = render({ plan: Object.assign({}, TYPED, { saved: true }), onPlan() {} });
if (/Float plan ready to send/.test(savedR)) ok("a lifted `saved` still opens the ready-to-send panel");
else fail("`saved` no longer reaches the ready-to-send panel");
if (!/Float plan ready to send/.test(controlled)) ok("...and an unsaved plan does not show it");
else fail("the ready-to-send panel shows on an UNSAVED plan");

// ---- 4. `checkedIn` likewise: losing it re-presents a party that has checked in as overdue.
const inR = render({ plan: Object.assign({}, TYPED, { saved: true, checkedIn: true }), onPlan() {} });
if (/Checked [Ii]n [Ss]afe/.test(inR)) ok("a lifted `checkedIn` still shows as checked in");
else fail("`checkedIn` no longer reaches the panel");

// ---- 5. THE UNCONTROLLED PATH MUST STILL WORK, or this breaks SafetyTab, the other call site.
const uncontrolled = render({ defaults: { route: "West Ridge" } });
if (uncontrolled.length > 1200 && uncontrolled.includes("West Ridge"))
  ok("with no plan prop it falls back to its own state (SafetyTab is untouched)");
else fail("the uncontrolled path is broken — SafetyTab would render nothing usable");
if (!/Float plan ready to send/.test(uncontrolled)) ok("...and starts unsaved");
else fail("the uncontrolled path starts already saved");

// ---- 6. THE WIRING, AS SOURCE. A merge that keeps the component and drops the props at the call
// site is silent: FloatPlan falls back, every assertion above still passes, and the form is lost
// again. Nothing else in the repo can see that.
//
// THE FORM MOVED OFF THE ROUTE PAGE to Crews › Float plans (lib/FloatPlans.jsx), so that is the
// call site asserted here; the route page now only LINKS there (asserted below, so a revert that
// puts a second, unwired form back on the route's Safety tab is seen).
//
// COMMENTS ARE STRIPPED BEFORE THE TAG IS MATCHED, and this was ASYMMETRIC until an injection
// case caught it: section 8 stripped for the crew site (core carries three comments quoting
// `<FloatPlan/>` to explain the defect) while this one read RAW source. So a comment mentioning
// the tag ABOVE the real call site made the guard match the EXPLANATION and report a correctly
// wired app as broken — a guard failing on its own documentation, the trap check:ci-cancel
// records.
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");
// readAppFile: RouteDetail.jsx with the components moved out of it (PR52 on) stitched back in.
const rdRaw = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
const rd = strip(rdRaw);
const fpRaw = fs.readFileSync(path.join(ROOT, "lib", "FloatPlans.jsx"), "utf8");
const fp = strip(fpRaw);
const site = fp.match(/<FloatPlan\b[^>]*>/);
if (!site) fail("ANCHOR LOST: lib/FloatPlans.jsx no longer renders <FloatPlan …> — nothing above is wired");
else {
  const tag = site[0];
  if (/\bplan=\{/.test(tag) && /\bonPlan=\{/.test(tag) && /\bscope=\{/.test(tag)) ok("Crews › Float plans passes plan, onPlan AND scope");
  else fail(`Crews › Float plans' call site does not pass plan/onPlan/scope — the form will be lost again: ${tag}`);
}
if (/floatPlanState\(/.test(fp)) ok("Crews › Float plans seeds it from floatPlanState(), not a second copy of the shape");
else fail("lib/FloatPlans.jsx does not use floatPlanState() — the field list is duplicated and will drift");

// ---- 7. And the state must be owned ABOVE the conditional branch, or lifting it changes nothing:
// the open plan renders inside `isOpen&&openSt?…`, so the state has to be the hub's, not the row's.
const gate = fp.indexOf("isOpen&&openSt?");
const decl = fp.indexOf("[openSt,setOpenSt]=useState(");
if (decl >= 0 && gate >= 0 && decl < gate) ok("the open plan's state is declared ABOVE the branch that renders it");
else fail("the float plan state is not declared above the branch that unmounts the form");
/* THE ROUTE PAGE DRAWS THE PLAN AGAIN, IN PLACE (2026-11-18). What this section guarded against was a CONTROLLED
   form whose state lived in a branch the Plan tab unmounts. The route card's form has the crew card's shape instead:
   uncontrolled, kept by the device copy its scope saves under who — so it must pass both, and the hub link stays. */
const rdTag = rd.match(/<FloatPlan\b[^>]*>/);
if (rdTag && !(/\bscope=\{/.test(rdTag[0]) && /\bwho=\{/.test(rdTag[0]))) fail(`the route page draws a <FloatPlan> without scope AND who — leaving the tab loses the form: ${rdTag[0]}`);
else if (!/onFloatPlan\(route\)/.test(rd)) fail("the route page no longer links to Crews › Float plans");
else ok(rdTag ? "the route page's in-place float plan passes scope AND who, and still links to Crews › Float plans" : "the route page LINKS to Crews › Float plans");

// ---- 8. THE SECOND CALL SITE. SafetyTab (the crew safety screen) has the same shape and is the
// WORSE of the two: "Team Alignment" and "Float Plan" are a two-button pair, so the control most
// likely to be tapped mid-fill is the one that clears the form. It is asserted HERE rather than in
// a second probe so the two call sites cannot drift — FloatPlan's internal fallback means a site
// that quietly stops opting in still renders perfectly.
const coreBare = readCoreSource()
  .replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");

/* THE CREW CARD DRAWS ONE TOO (Step 3B, 2026-11-18), and the lib sources are concatenated, so the FIRST
   <FloatPlan> in coreBare may be the card's. SafetyTab's is the one AFTER its view==="float" branch. */
const sfGate = coreBare.indexOf('view==="float"');
const crewTag = sfGate >= 0 ? coreBare.slice(sfGate).match(/<FloatPlan\b[^>]*>/) : null;
if (!crewTag) fail("ANCHOR LOST: SafetyTab no longer renders <FloatPlan …>");
else if (/\bplan=\{/.test(crewTag[0]) && /\bonPlan=\{/.test(crewTag[0]))
  ok("SafetyTab passes BOTH plan and onPlan");
else fail(`SafetyTab's call site does not pass plan/onPlan — the crew form is still lost: ${crewTag[0]}`);

const crewDecl = coreBare.indexOf("[floatPlan,setFloatPlan]");
const crewGate = coreBare.indexOf('view==="float"');
if (crewDecl >= 0 && crewGate >= 0 && crewDecl < crewGate)
  ok('the crew state is declared ABOVE the view==="float" branch');
else fail("the crew float plan state is not declared above the branch that unmounts the form");

// Both sites must seed from the SAME exported initialiser, or the eleven-key shape has two copies.
// SCOPED TO THE DECLARATION, not a file-wide count: `floatPlanState` also appears as its own
// definition and inside FloatPlan's fallback, so a >=2 threshold is still met after the crew site
// stops using it — injection case 2 MISSED on exactly that before this was tightened.
const crewSeed = coreBare.match(/\[floatPlan,setFloatPlan\]\s*=\s*useState\(([^;]{0,120})/);
if (!crewSeed) fail("could not read the crew declaration back");
else if (/floatPlanState\(/.test(crewSeed[1])) ok("the crew site seeds from floatPlanState()");
else fail(`the crew site does not seed from floatPlanState() — the eleven-key shape is duplicated: ${crewSeed[1].trim()}`);

// ---- 8a. A FILING HANDLER THAT FILES (2026-11-18). PR #3369 left the crew Safety screen with
// `onFiled={safetyCrew?()=>(form)=>fileCrewFloatPlan(…):undefined}` — a function RETURNING the handler, so Save
// there never filed; TypeScript accepts it (a function is assignable to a void return). No onFiled may be an
// arrow whose body is another arrow.
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(jsx?|tsx?)$/.test(e.name) ? [path.join(d, e.name)] : []);
  const srcs = [path.join(ROOT, "ClimbMatch.jsx"), ...walk(path.join(ROOT, "lib")), ...walk(path.join(ROOT, "src"))];
  const curried = [];
  for (const f of srcs) for (const m of strip(fs.readFileSync(f, "utf8")).matchAll(/\bonFiled(?:Crew)?=\{[^}]{0,80}?\(\s*\)\s*=>\s*\(?\s*\(?[\w\s:,<>{}\[\]|]*\)?\s*=>/g)) curried.push(`${path.relative(ROOT, f)}: ${m[0].slice(0, 90)}`);
  if (curried.length) fail(`an onFiled handler returns a function instead of filing — Save never reaches fileCrewFloatPlan: ${curried.join(" | ")}`);
  else ok("every onFiled wiring files when called (no arrow that only returns another arrow)");
}

// ---- 8b. THE CREW CARD'S INLINE PLAN (Step 3B). It is UNCONTROLLED on purpose — the card's sheet unmounts it on
// close — so what keeps the eleven fields is the device copy: it MUST pass scope (and who, the key the copy is
// filed under). Without scope FloatPlan saves nothing and a closed sheet loses the form, the defect this guard is for.
{
  const ccBare = fs.readFileSync(path.join(ROOT, "lib", "CrewCard.jsx"), "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");
  const ccTag = ccBare.match(/<FloatPlan\b[^>]*>/);
  if (!ccTag) ok("the crew card draws no float plan of its own");
  else if (/\bscope=\{/.test(ccTag[0]) && /\bwho=\{/.test(ccTag[0])) ok("the crew card's inline float plan passes scope AND who, so a closed sheet keeps it on the device");
  else fail(`the crew card's inline <FloatPlan> does not pass scope and who — closing the sheet loses the form: ${ccTag[0]}`);
}

// ---- 9. THE SAME DEFECT ONE SUB-TAB OVER: <Calculator/>.
// The planner's own inputs — fitness, pack weight, party size, departure — lived in local state
// inside a component rendered ~17k characters into the `tab==='planner'` branch. Tapping Safety to
// check the hazards unmounted it and reverted all four (pack 10kg, party 2, depart 06:00), so the
// climber came back to a DIFFERENT estimated summit time than the one they had just read, with
// nothing on screen saying it had changed. A lighter pack reads FASTER — the optimistic direction
// #641 records for the return tile.
//
// ONE OF THE FOUR WAS ALREADY LIFTABLE AND NOBODY HAD WIRED IT: `fit`/`setFit` props existed and
// the single call site passed neither, so `fitProp` was undefined and fitness fell back to local
// state like the rest. A lift nothing hands state to is not a lift, and its presence made the
// component LOOK migrated.
//
// SOURCE-ONLY, and that is the half that matters: `calc`/`onCalc` are optional by design, exactly
// like `plan`/`onPlan`, so dropping them at the call site makes Calculator revert to its own state
// silently — the component still renders and every render assertion still passes. That is the
// reasoning in this file's own header, applied to the second member of the class.
//
// THE GUARD'S NAME IS NOW NARROWER THAN ITS CONTENTS. The rename is deliberately not done in the
// same change — the precedent check:topo-outage-copy records.
const calcSite = rd.match(/<Calculator\b[^>]*>/);
if (!calcSite) fail("ANCHOR LOST: RouteDetail no longer renders <Calculator …> — the planner wiring is unchecked");
else {
  const tag = calcSite[0];
  if (/\bcalc=\{/.test(tag) && /\bonCalc=\{/.test(tag)) ok("RouteDetail passes BOTH calc and onCalc to <Calculator/>");
  else fail(`Calculator's call site does not pass calc/onCalc — the planner inputs will be lost again: ${tag}`);
}
if (/\[calcInputs,\s*setCalcInputs\]\s*=\s*useState\(/.test(rd))
  ok("the planner inputs are held by RouteDetail, outside the branch a sub-tab switch unmounts");
else fail("RouteDetail does not own the planner inputs — a sub-tab switch will discard them again");
if (!/const \[pack,setPack\]=useState\(/.test(rd))
  ok("...and Calculator keeps no second, local copy of them");
else fail("Calculator still declares its own pack/party/depart state — the lifted copy is shadowed");

// ---- 10. A STRAY TAP MUST NOT DESTROY TYPED BETA: <SuggestFix/>'s backdrop.
// Third member of this class, and the first where the work is lost to a DISMISSAL rather than to
// an unmount. The contribute form holds up to 35 inputs and its backdrop closed unconditionally,
// so one tap beside the panel discarded everything a climber had written — no warning, no undo.
// The inner panel already stops propagation, so only a genuine outside tap reaches it.
//
// Gated on the form's OWN emptiness signal, `canSubmit` (= totalUpdates > 0), which the submit
// button already computes — not a second notion of "dirty" that could drift from it. An untouched
// form still dismisses on a backdrop tap, which is what keeps an accidental open cheap to leave.
//
// SOURCE-ONLY and for the same reason as section 9: removing the condition restores a working,
// rendering dialog that simply throws work away, so no render assertion can see it. check:dialog-
// dismiss is satisfied either way — the ✕ and Cancel are untouched, which is what makes gating the
// backdrop safe rather than a way of trapping somebody.
const fixTag = rd.match(/createPortal\(<(?:div|PopupFrame)[^>]*? onClick=\{[^}]*\} role="dialog" aria-modal="true" aria-label="Contribute info"/);
if (!fixTag) fail("ANCHOR LOST: SuggestFix's backdrop tag moved — the contribute form's dismissal is unchecked");
// The condition is `totalUpdates>0`, not `canSubmit` (2026-12-09): canSubmit is false while a REQUIRED Why is
// still empty (a removal, or a correction to a locked detail since 0641), so with it a stray tap threw away a
// typed correction before the climber reached the Why box at the foot of the form.
// `close` since 2026-12-25: it asks before discarding anything typed that is not yet a complete edit.
else if (/onClick=\{totalUpdates>0\?undefined:close\}/.test(fixTag[0]) && /const close=function\(\)\{leave\(onClose\);\}/.test(rd) && /askConfirm\(\{title:"Discard your edits\?"/.test(rd))
  ok("SuggestFix's backdrop only dismisses an EMPTY form — typed beta survives a stray tap");
else fail(`SuggestFix's backdrop dismisses unconditionally — a tap beside the panel discards up to 35 typed fields: ${fixTag[0].slice(0, 120)}`);
if (/const canSubmit=totalUpdates>0/.test(rd))
  ok("...and it reuses the form's own emptiness signal rather than a second one that could drift");
else fail("`canSubmit` is gone — the backdrop gate is keyed on something that no longer exists");

if (ran < EXPECTED) {
  console.log(`  FAIL  only ${ran} of ${EXPECTED} assertions RAN — this guard reports presence, so a`);
  console.log("        shortened run is a broken scan printing a clean sweep, not a clean tree.");
  bad++;
}

console.log(bad ? `\n${bad} problem(s).` : `\ncheck:float-plan-persistence: ok — ${ran} assertions; a filed float plan survives leaving the tab.`);
process.exit(bad ? 1 : 0);
