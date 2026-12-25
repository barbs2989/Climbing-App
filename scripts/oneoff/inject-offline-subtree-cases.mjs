// Planted bugs for scripts/oneoff/probe-offline-subtree-search.mjs: each puts one line of the device's search back to the
// naive version of the SQL it mirrors. The reader is in lib/offlineStore.js and the row rules in lib/offlineRows.js.
//   node scripts/oneoff/inject-offline-subtree-cases.mjs [part of a case name]
import { runPlantedBugs } from "../lib/planted-bugs.mjs";

const STORE = "lib/offlineStore.js", ROWS = "lib/offlineRows.js";
const says = (t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

runPlantedBugs({
  guard: "scripts/oneoff/probe-offline-subtree-search.mjs",
  cases: [
  {
    name: "bare-prefix-subtree",
    why: "the subtree test becomes a string prefix, so `wa_index` swallows `wa_index_town_wall`",
    file: STORE,
    find: 'a.path.startsWith(prefix)',
    repl: 'a.path.startsWith(root.path)',
    expect: says("pulled in a SIBLING area's routes"),
  },
  {
    name: "null-grade-passes-a-maximum",
    why: "an ungraded route floods every 'and under' search — `Number(null) <= 10` is true",
    file: ROWS,
    find: 'if (f.maxGrade != null && (gn == null || gn > f.maxGrade)) return false;',
    repl: 'if (f.maxGrade != null && Number(r.grade_num) > f.maxGrade) return false;',
    expect: says("maxGrade admitted the wrong rows"),
  },
  {
    name: "boulder-pitches-read-as-unknown",
    why: "0074's roped/bouldering distinction is lost and boulder problems pass a pitch filter",
    file: ROWS,
    find: "if (f.minPitches != null) {\n    const raw = numOrNull(r.pitches);\n    const p = raw ? raw : (r.discipline === \"bouldering\" ? 0 : 1);",
    repl: "if (f.minPitches != null) {\n    const raw = numOrNull(r.pitches);\n    const p = raw ? raw : 1;",
    expect: says("boulder problem passed a pitch filter"),
  },
  {
    name: "nulls-first-on-desc",
    why: "Postgres's own default for `desc` — every unrated route would lead a 'best first' list",
    file: STORE,
    find: '  if (a == null) return 1;\n  if (b == null) return -1;',
    repl: '  if (a == null) return desc ? -1 : 1;\n  if (b == null) return desc ? 1 : -1;',
    expect: says("stars_desc ordering is wrong"),
  },
  {
    name: "completeness-gate-gone",
    why: "a half-downloaded state gets searched, and a truncated catalog reads as the whole one",
    file: STORE,
    find: '  if (!ok.has(root._state)) return null;',
    repl: '  if (false) return null;',
    expect: says("half-downloaded state was searched"),
  },
  {
    name: "empty-read-as-absent",
    why: "a filter matching nothing reports as a failed read instead of 'no routes match'",
    file: STORE,
    find: '  return rows.slice(off, off + f.pageSize);',
    repl: '  const _out = rows.slice(off, off + f.pageSize); return _out.length ? _out : undefined;',
    expect: says("instead of []"),
  },
  /* ── must stay SILENT ────────────────────────────────────────────────────────────────────── */
  {
    name: "comment-naming-the-rule",
    why: "a comment quoting the forbidden shape is documentation, and a probe flagging it would\n"
      + "       forbid explaining the rule",
    file: ROWS,
    find: '// `q is null or q = \'\'` in the SQL',
    repl: '// startsWith(root.path) is NOT the subtree test. `q is null or q = \'\'` in the SQL',
    expect: null,
  },
  {
    name: "same-rule-written-longhand",
    why: "the null-grade guard spelled out is the same rule, and a probe pinned to one phrasing\n"
      + "       would forbid tidying it",
    file: ROWS,
    find: 'if (f.minGrade != null && (gn == null || gn < f.minGrade)) return false;',
    repl: 'if (f.minGrade != null) { if (gn === null) return false; if (gn < f.minGrade) return false; }',
    expect: null,
  },
  ],
});
