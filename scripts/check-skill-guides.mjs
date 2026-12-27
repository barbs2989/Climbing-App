#!/usr/bin/env node
// check:skill-guides — EVERY PROFILE SKILL HAS A CARD, and every card is whole.
//
// Owner, 2026-12-26: "Research the skills and audit the ones we have now to add more information to each one. Make
// sure the info is right." Before that audit 19 of the 49 live skills had no card at all (a skill name on a profile
// that nothing opened), two pairs shared one card, and five links were dead or off-topic. This holds the shape that audit left:
//   1. every SKILLS key (ClimbMatchCore.jsx) opens a card through skillGuide(), and no card is keyed by a skill
//      that does not exist;
//   2. a card says what, when, 3-5 things that go wrong, how to keep it current and what to settle with a new
//      partner, and links to 2-3 https pages, each named "Publisher: Title";
//   3. its `courses` kind exists in COURSES, and every kind but "none" lists at least one course;
//   4. no card text carries an em or en dash, an emoji, or a word that calls a climber competent or certified.
// What it CANNOT see: whether a sentence is TRUE. That was settled by reading sources (the PR that added this
// guard lists them); a new or changed claim needs the same reading, not a green run here.
//
//   node scripts/check-skill-guides.mjs          # static, in the build
//   node scripts/check-skill-guides.mjs --live   # also fetches every link (hand-run: it reads the web, and some
//                                                # publishers answer a script with 403 where a browser gets the page)

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const dead = (m) => { console.error(`check:skill-guides FAILED — ${m}. Nothing below was checked.`); process.exit(1); };
let failures = 0;
const fail = (m) => { failures++; console.log("  FAIL  " + m); };

const core = fs.readFileSync(path.join(ROOT, "ClimbMatchCore.jsx"), "utf8");
const at = core.search(/(^|[\s;,])SKILLS=\{/m);
if (at < 0) dead("could not find `SKILLS={` in ClimbMatchCore.jsx");
const end = core.indexOf("};", at);
const skillKeys = [...core.slice(at, end).matchAll(/([A-Za-z0-9_]+):\{label:"/g)].map((m) => m[1]);
if (skillKeys.length < 40) dead(`read only ${skillKeys.length} SKILLS keys; the list holds about 50, so the reader is broken`);

const { SKILL_GUIDES, COURSES, skillGuide } = await import(pathToFileURL(path.join(ROOT, "lib", "skillGuides.js")).href);
const cardKeys = Object.keys(SKILL_GUIDES);
if (cardKeys.length < 40) dead(`lib/skillGuides.js holds only ${cardKeys.length} cards`);

for (const k of skillKeys) if (!skillGuide(k)) fail(`skill "${k}" has no card: its name on a profile opens nothing`);
for (const k of cardKeys) if (!skillKeys.includes(k)) fail(`card "${k}" is keyed by a skill SKILLS does not have`);

// THE SMALL KEY LIST (lib/skillGuideKeys.js) is what a profile asks, so the cards' text can load on the tap. It is
// a hand copy of the cards' keys: one missing and that skill's name stops being a link, with nothing else to notice.
const { GUIDE_KEYS, GUIDE_ALIAS, hasSkillGuide } = await import(pathToFileURL(path.join(ROOT, "lib", "skillGuideKeys.js")).href);
for (const k of cardKeys) if (!GUIDE_KEYS.has(k)) fail(`card "${k}" is missing from GUIDE_KEYS (lib/skillGuideKeys.js): its name on a profile would open nothing`);
for (const k of GUIDE_KEYS) if (!cardKeys.includes(k)) fail(`GUIDE_KEYS names "${k}", which has no card: its name would open an empty sheet`);
for (const k of new Set([...skillKeys, ...cardKeys, ...Object.keys(GUIDE_ALIAS), "no-such-skill", ""])) if (hasSkillGuide(k) !== !!skillGuide(k)) fail(`hasSkillGuide("${k}") says ${hasSkillGuide(k)} and the cards say ${!!skillGuide(k)}`);
// And the text must stay off the first screen: only the sheet may read the cards.
for (const f of ["src/components/SkillGuideLink.tsx", "src/components/FullProfile.tsx", "src/components/PartnerRequirementsPanel.tsx"]) {
  if (/from\s+"[^"]*\/skillGuides\.js"/.test(fs.readFileSync(path.join(ROOT, f), "utf8"))) fail(`${f} imports lib/skillGuides.js: that puts 78 KB of guide text back in the first download. Ask lib/skillGuideKeys.js`);
}

const BAD = /[\u2013\u2014]|\p{Extended_Pictographic}/u;
const CLAIM = /\b(competent|certified|verified|qualified to)\b/i;
const urls = new Map();
for (const [k, c] of Object.entries(SKILL_GUIDES)) {
  if (!["F", "I", "A", "G"].includes(c.tier)) fail(`${k}: tier "${c.tier}"`);
  for (const f of ["what", "when", "practice", "partner"]) if (typeof c[f] !== "string" || c[f].trim().length < 8) fail(`${k}: no "${f}" line`);
  if (!Array.isArray(c.watch) || c.watch.length < 3 || c.watch.length > 5) fail(`${k}: ${Array.isArray(c.watch) ? c.watch.length : "no"} "what goes wrong" points (3 to 5)`);
  if (!Array.isArray(c.links) || c.links.length < 2 || c.links.length > 3) fail(`${k}: ${Array.isArray(c.links) ? c.links.length : "no"} links (2 or 3)`);
  if (!Object.prototype.hasOwnProperty.call(COURSES, c.courses)) fail(`${k}: courses "${c.courses}" is not a COURSES kind`);
  const text = [c.what, c.when, ...(c.watch || []), c.carry || "", c.practice, c.partner, ...(c.links || []).map((l) => l.label)];
  for (const s of text) {
    if (BAD.test(s)) fail(`${k}: a dash or emoji in "${s.slice(0, 60)}"`);
    if (CLAIM.test(s)) fail(`${k}: calls someone competent, certified or verified in "${s.slice(0, 60)}"`);
  }
  for (const l of c.links || []) {
    if (!/^https?:\/\/[^\s]+$/.test(l.url)) fail(`${k}: link "${l.label}" has no web address`);
    if (!/^[^:]{2,60}: .{3,}/.test(l.label)) fail(`${k}: link label "${l.label}" is not "Publisher: Title"`);
    urls.set(l.url, k);
  }
}
for (const [kind, list] of Object.entries(COURSES)) {
  if (kind !== "none" && !list.length) fail(`COURSES.${kind} lists no course`);
  for (const l of list) { if (!/^https:\/\//.test(l.url)) fail(`COURSES.${kind}: "${l.label}" has no https address`); urls.set(l.url, "courses:" + kind); }
}

if (process.argv.includes("--live")) {
  const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 12_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36";
  let blocked = 0;
  for (const [u, k] of urls) {
    try {
      const r = await fetch(u, { redirect: "follow", headers: { "user-agent": UA, accept: "text/html,*/*" }, signal: AbortSignal.timeout(30000) });
      if (r.status === 403) { blocked++; console.log(`  403   ${k}: ${u} (refuses scripts; open it in a browser)`); }
      else if (!r.ok) fail(`${k}: ${u} answered ${r.status}`);
    } catch (e) { fail(`${k}: ${u} did not load (${e.message})`); }
  }
  console.log(`check:skill-guides --live: ${urls.size} links fetched, ${blocked} refused a script.`);
}

if (failures) { console.error(`check:skill-guides FAILED — ${failures} finding(s) above.`); process.exit(1); }
console.log(`check:skill-guides: ${skillKeys.length} skills, ${cardKeys.length} cards, ${urls.size} links, ${Object.keys(COURSES).length} course kinds: every skill opens a whole card.`);
