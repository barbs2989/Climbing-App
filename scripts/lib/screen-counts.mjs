// Two screens counting the SAME list must not disagree.
//
// #1203: the Profile said "My objectives · 3 active" while the Logbook said "4 climbs to go" and
// Home said "4 routes" — about one list. The Profile had forked the app's completion test and
// counted a route you TURNED AROUND on as done. Every guard passed: each number was well-formed,
// each screen rendered, nothing was NaN. Nobody was asking whether they agreed.
//
// That is the mechanisable half of the three defects found by hand-reading browser snapshots
// (#1181, #1193, #1203). The other half — is a labelled value the right KIND of thing — needs
// judgement. This does not attempt it.
//
// THE RELATIONS ARE NOT ALL EQUALITY, and getting that wrong would make the guard fire on correct
// data the first time anybody finishes an objective. Home's "N routes" is the TOTAL; the other two
// are total-minus-completed. They coincide today only because nothing in the seed demo is
// completed. So:
//
//   "N climbs to go"  ==  "N active"        both are not-yet-completed. Must be equal.
//   "N routes"        >=  "N active"        total cannot be less than the unfinished part.
//
// An equality across all three would have been green on the demo and red the day a climber ticked
// something — a guard that breaks on correct behaviour is worse than the hole it closes.
//
// Reads text captured by check:ui, so it costs no extra browser time and is testable against a
// saved --snapshot without a browser at all.

// A relation is declared, never inferred. `find` returns the number a screen states, or null if
// that screen does not state it — absent is NOT zero, and a group with fewer than two readable
// numbers is reported as unmeasured rather than passing silently.
const num = (text, re) => { const m = re.exec(text || ""); return m ? Number(m[1]) : null; };

// Narrow a screen to one section before reading, bounded by the headings either side rather than
// by a character count. Returns "" when the opening heading is absent, so a moved section reads as
// unmeasured instead of matching whatever else is on the page.
const sectionOf = (text, [from, to]) => {
  const s = String(text || "");
  const a = from.exec(s); if (!a) return "";
  const rest = s.slice(a.index + a[0].length);
  const b = to ? to.exec(rest) : null;
  return b ? rest.slice(0, b.index) : rest;
};

export const COUNT_GROUPS = [
  {
    name: "objectives",
    // The label a climber reads, so a rename of the copy fails here rather than drifting.
    reads: [
      // No Home read: the Jump back in tiles stopped showing counts (owner 2026-11-14), so Home
      // no longer states this number and the Home >= Profile pair went with it.
      // SCOPED TO THE MY OBJECTIVES SECTION, not the screen. The Logbook also renders a badge per
      // CUSTOM LIST ("Summer Wasatch Tick · 1 climb to go"), so an unanchored read takes whichever
      // comes first and would compare a different list. Found by mutating a snapshot: renaming the
      // objectives copy still produced a number, from the custom list.
      //
      // The scope is the SECTION, never a character window. A `{0,400}` window was tried and it
      // silently stopped finding the badge on the older snapshot — where the leaked comment #1181
      // fixed sits between the heading and the number and pushes it out of range. A fixed window
      // encodes a guess about the size of the thing you are looking at, and it was wrong on the
      // one snapshot that carries the defect this guard exists for.
      { screen: "Logbook", label: "N climbs to go", section: [/MY OBJECTIVES/i, /CUSTOM LISTS/i],
        re: /(\d+)\s+climbs?\s+to\s+go\b/i,
        // With no objective the section prints no badge at all, only this line (see ZERO below).
        zero: /^Nothing here yet — open a climb and tap Save/m },
      // "My objectives · N active" sits in Your Logbook, on the Profile screen's ACTIVITY tab since the
      // screen split into Profile · Activity · Review; check:ui captures that tab as "Profile:Activity".
      { screen: "Profile:Activity", label: "N active",       re: /My objectives\s*\n\s*(\d+)\s+active\b/i },
    ],
    // Only the pair that answers the SAME question is required equal.
    equal: ["Logbook", "Profile:Activity"],
  },
  {
    name: "friends",
    reads: [
      // The link reads "See all friends (N) →" since it moved into the Crew tab's headline box (#1881).
      { screen: "Crew:Friends", label: "See all (N)",   re: /See all (?:friends )?\((\d+)\)/i, zero: /^No friends yet — /m },
      // THE ROWS UNDER IT, counted -- one "Message" button per friend row, between that link and
      // "Find more friends →". This used to be a "Friends badge" read, /Friends\s*\n?\s*(\d+)/,
      // written (#1227) when the box carried a count beside its title. #1881 removed that badge and
      // the read did NOT go unmeasured: it matched "Friends" (the ← Crews row's repeated title)
      // followed by "2 online now", and compared the ONLINE count with the friend count for weeks,
      // agreeing only because every fixture friend is online. #2430 dropped the repeated title and
      // the read finally found nothing. The list is the second statement of the count, so it is the
      // honest comparison -- the online chip is a different question.
      { screen: "Crew:Friends", label: "friend rows listed", section: [/See all (?:friends )?\(\d+\)/i, /Find more friends/i],
        re: /^Message$/gm, count: true, zero: /^No friends yet — /m },
    ],
    sameScreenPair: true,
    // The list draws the first FIVE friends (`.slice(0,5)` in ClimbMatch.jsx) and "See all" opens
    // the rest, so the rows equal the count only up to five.
    listCap: 5,
  },
];

// ZERO IS STATED IN WORDS. A screen with nothing to count prints no number: the Logbook says
// "Nothing here yet…" where the badge would be, and Friends says "No friends yet…" with no "See all
// (N)" and no rows. Since #4089 removed the seeded examples that is what check:ui's guest sees on
// every run, and both groups reported NOT COMPARED for six days: correct screens, read as unreadable.
// A read may therefore name the line (`zero`) with which its screen says "none"; when the number is
// absent and that line is on the screen, the read is 0.
//   This cannot hide a disagreement. The line makes ONE read zero; if the other screen states a
// number, the pair is compared as usual and 0 vs 3 fails. And absent is still not zero: with neither
// the number nor the line on screen, the read stays unmeasured.
//
// A screen the walk never captured makes every comparison in its group vacuous, so say so.
export function checkScreenCounts(screens) {
  const out = [];
  for (const g of COUNT_GROUPS) {
    const got = g.reads.map(r => {
      const text = r.section ? sectionOf(screens[r.screen], r.section) : screens[r.screen];
      // A `count` read is HOW MANY times `re` matches. A section that is not there is absent, not
      // zero rows -- otherwise a moved heading would read as an empty list and "disagree".
      let value = r.count ? (text ? (String(text).match(r.re) || []).length : null) : num(text, r.re);
      // The empty-state line is looked for on the whole SCREEN: the section a count read is scoped to
      // is bounded by a heading that an empty list does not draw.
      if (value == null && r.zero && r.zero.test(String(screens[r.screen] || ""))) value = 0;
      return { ...r, value };
    });
    const readable = got.filter(x => x.value != null);
    if (readable.length < 2) {
      out.push({ group: g.name, kind: "unmeasured",
        msg: `only ${readable.length} of ${g.reads.length} counts could be read` +
             ` (${got.map(x => `${x.screen}/${x.label}=${x.value == null ? "absent" : x.value}`).join(", ")})` +
             ` — the copy changed or the screen was not captured, so nothing was compared` });
      continue;
    }
    if (g.sameScreenPair) {
      const [a, b] = readable;
      const cap = v => g.listCap ? Math.min(v, g.listCap) : v;
      if (cap(a.value) !== cap(b.value))
        out.push({ group: g.name, kind: "disagree",
          msg: `${a.screen} says ${a.label}=${a.value} and ${b.label}=${b.value} on the same screen` +
               (g.listCap ? ` (the list shows up to ${g.listCap})` : "") });
      continue;
    }
    const byScreen = Object.fromEntries(got.map(x => [x.screen, x]));
    // FAIL CLOSED ON A MISSING SIDE. Skipping a relation whose screen was not captured is a
    // vacuous pass: deleting the Profile from a snapshot made this report NOTHING, because the
    // group still had two readable counts and the pair quietly had an undefined half. A relation
    // that cannot be evaluated has to say so.
    const needed = new Set([...(g.equal || []), ...(g.atLeast || []).flat()]);
    const missing = [...needed].filter(sc => !byScreen[sc] || byScreen[sc].value == null);
    if (missing.length) {
      out.push({ group: g.name, kind: "unmeasured",
        msg: `cannot compare — ${missing.join(", ")} did not state its count` +
             ` (${got.map(x => `${x.screen}/${x.label}=${x.value == null ? "absent" : x.value}`).join(", ")})` });
      continue;
    }
    if (g.equal) {
      const [x, y] = g.equal.map(s => byScreen[s]);
      if (x && y && x.value != null && y.value != null && x.value !== y.value)
        out.push({ group: g.name, kind: "disagree",
          msg: `${x.screen} says ${x.label}=${x.value} but ${y.screen} says ${y.label}=${y.value}` +
               ` — these answer the SAME question and cannot differ` });
    }
    for (const [hi, lo] of (g.atLeast || [])) {
      const a = byScreen[hi], b = byScreen[lo];
      if (a && b && a.value != null && b.value != null && a.value < b.value)
        out.push({ group: g.name, kind: "disagree",
          msg: `${a.screen} says ${a.label}=${a.value}, which is LESS than ${b.screen}'s ${b.label}=${b.value}` +
               ` — a total cannot be smaller than the part of it still unfinished` });
    }
  }
  return out;
}
