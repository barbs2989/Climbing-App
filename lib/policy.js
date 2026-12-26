import { MONTHS_LONG } from "./months.js";
// The published version of the Terms and Privacy Policy, and the one thing that makes
// "by creating an account you agree to these Terms" mean anything: a record of WHICH text
// an account agreed to.
//
// Bump this whenever either document changes materially. It is a DATE rather than a counter
// so the value is legible in a database row without a lookup table, and it is the same string
// the documents display as their "Last updated", so the version a user sees and the version
// recorded against their account cannot drift.
// 2026-10-08: Community Guidelines added (zero tolerance), account deletion became immediate, and the
// Privacy Policy now discloses automatic screening and how reports and moderation work (0263-0266).
// 2026-10-23: the Privacy Policy discloses the optional gender (0359) and the onboarding location lookup.
// 2026-10-24: the Privacy Policy says partner search can be filtered to climbers of the searcher's own gender.
// 2026-11-04: the Privacy Policy discloses error reports sent from a climber's device (0399).
// 2026-11-18: the Privacy Policy discloses optional pronouns (0475), and that any signed-in climber can filter
// partner search to one or more genders (it was: only to the searcher's own).
// 2026-11-23: the Privacy Policy says a crew's organizer can save where the crew will meet — a name and, if they
// add one, a point on the map (0484) — and who can read it. Same day: it also says a climber can list themselves
// as a partner for one climb (0489), and what signed-in climbers then see.
// Same day again: the list of what a report kept to friends, a crew or Just me shares anonymously now names
// everything it does share -- the nights out and listed camps (0358), the rappels (0508) and the sun vote.
// And once more: crewmates' reports after a crew's day (on time, late, cancelled, didn't show, or called off), who sees
// them and when, the reply, and that other climbers see only counts, which feed the match % (0519, reliability).
// 2026-11-24: the bump those amendments needed. "2026-11-23" was set at 08:39 that morning (#3671), and the Privacy
// Policy then changed four more times under it (#3698, #3700, #3822, #3838 — the last adding crewmates' trip reports),
// so an account that accepted on the 23rd's morning recorded the same version as one that read the reliability text.
// Same shape as the 2026-09-24 F16 finding. Bumped so every account is asked once to accept the text it now governs.
// 2026-11-25: the Privacy Policy says the app no longer asks for or uses an emergency contact (owner, 2026-11-25), and that
// one saved before then is still held, visible only to its owner, until the table is dropped.
// 2026-12-10: the Privacy Policy's Data retention section says what the Delete your account page has said since
// 2026-11-26: route information a climber contributed to the shared catalog stays, without their name. The
// delete-account function now does that (it deleted those rows), and removes the "why" they wrote with it.
// 2026-12-09: the Privacy Policy says what a vouch shows (the climb the two did together and its month), that
// signed-in climbers read it, and that its receiver can hide or report it (0640).
// 2026-12-23: the Privacy Policy says a base check-in that helps confirm a climb's start earns contribution points,
// which count in the climber's total for that area on Top contributors and Ranks (0672).
// 2026-12-25: a privacy audit. The Privacy Policy now lists what was stored and not named (messages, comments and group
// posts, notification addresses, an email you invite to a crew, climb-page views), says a hazard vote or difficulty rating
// never names its voter (0685), that a private log of a saved climb is announced without a name (0368), that a search finds
// a hidden real name only by username, and that a copy of your data downloads at once.
// 2026-12-26: the Privacy Policy says an AI tool run by a service provider may read a REPORT (reason, note and the
// copied text; no names, no images; never one that may concern a child or sexual content) and suggest what to do to
// the person who decides (0693), and names that tool among the service providers.
// 2026-12-27: the Privacy Policy says an error report is also sent when the app cannot load or save something, that
// it names the screen, and that an AI service may read a report's message and where it happened (never the name or
// the account) to help find the fault: the agent team behind the Review desk's System map (0694). Written on the
// 26th and dated the 27th ON PURPOSE: "2026-12-26" was already the version of that morning's change (0693), two
// accounts had accepted it, and a second text under one version is the F16 finding again (see 2026-11-24 above).
export const POLICY_VERSION = "2026-12-27";
// What changed in this version, in one sentence, shown on the notice that asks an existing account to accept it. Apple
// 5.1.2(i) wants sharing with a third-party AI disclosed and explicitly agreed to, so the change is NAMED where the
// account says yes, not only inside the document. Rewrite (or empty) it with every bump.
export const POLICY_CHANGE_NOTE = "What changed: an AI service (Claude, by Anthropic) may read two things, never with names or images: the text of a report someone files, to help the person at ClimbMatch Safety who decides, and an error report your device sends when something breaks, to help us find and fix the fault.";

// How the documents render it. Kept here beside the version so a bump changes both at once —
// they were separate before, which is how the text came to say "June 2026" indefinitely.
export function policyVersionLabel(v) {
  const s = String(v || POLICY_VERSION);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  const MONTHS = MONTHS_LONG;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}
