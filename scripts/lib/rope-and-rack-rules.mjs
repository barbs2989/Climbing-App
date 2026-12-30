// TWO RULES A WRITER MUST CLEAR BEFORE IT WRITES, so the catalog stops drifting back between sweeps.
//
// The daily "Route data drift" check went red eighteen days running (2026-12-09 to 12-30) because the fill runs
// kept writing what two standing rules forbid, and each sweep only cleaned up after them:
//
//   ONE ROPE ONLY (owner, 2026-11-26)   The RAPPELS section describes one rope: no station past a single 70 m's
//       reach (37 m) and no two-rope wording in `rappels`, `rappel_count_note` or a station's text. A fill run
//       wrote station lists for descents that take two ropes; 197 routes broke the rule by 2026-12-30.
//   RACK IS THE PROTECTION ONLY (owner, 2026-10-15 and 2026-10-28)   A helmet, tape, a headlamp or a note about
//       the landing is not rack. The reader moves it off the card, but it is a filing error at the source.
//
// Both tests are the audits' own (audit:rappel-one-rope's `findings`, lib/rack.js's two classifiers), imported and
// not copied: what a writer may store and what the audit fails are the same question, asked once.
//
// A two-rope descent is still written down. It gets no station list, and `rappels` takes the one fixed sentence
// (TWO_ROPE_LINE in scripts/oneoff/rappel-gap-validate.mjs): "A single rope does not reach the stations on this
// descent, and no single-rope stations are recorded."
import { findings } from "../audit-rappel-one-rope.mjs";
import { rackFromText, isRackEntry, isNonRackGear } from "../../lib/rack.js";

// Problems with the rappel columns a writer is about to store. Pass only the columns being written:
// { rappel_detail?, rappels?, rappel_count_note? }. Returns sentences, empty when the values describe one rope.
export function oneRopeErrors(writing) {
  if (!writing || typeof writing !== "object") return [];
  const row = {};
  for (const k of ["rappel_detail", "rappels", "rappel_count_note"]) if (writing[k] != null) row[k] = writing[k];
  if (!Object.keys(row).length) return [];
  return findings(row).map((f) => (f.kind === "station"
    ? `the rappel list describes more than one rope (${f.detail}); a two-rope descent gets no station list, and rappels says a single rope does not reach`
    : `two-rope wording in ${f.detail}; the Rappels section describes one rope only`));
}

// The sentences of a rack text that name gear which is not rack (a helmet, tape, the water below a deep-water solo).
export function nonRackSentences(text) {
  if (typeof text !== "string" || !text.trim()) return [];
  return rackFromText(text).filter((s) => !isRackEntry(s) && isNonRackGear(s));
}
