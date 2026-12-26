// A NOTIFICATION, IN THE PARTS A ROW SHOWS (owner note, 2026-12-26: "You should be able to click on a
// notification to read more about what it is and the message ... We also might need a cleaner preview
// text. It's cut off all the time").
//
// Every row printed its whole sentence into two clamped lines, so most ended in "…" mid-thought:
// "Sam replied to you in the Liberty Ridge discussion: “I think the bergschr…". The row now shows the
// HEAD alone, a clause that says who did what and stands whole, and a tap unfolds the rest:
//
//   kind  what this is, in a word or two ("Reply", "Crew invite", "Trip follow-up")
//   head  the preview: who did what
//   more  the rest of the sentence, or the message itself in full (`msg`, where the builder has one)
//   open  the words on the button that goes there; null when the notice has nowhere to go
//
// One function for the bell, Home and the website's panel, so a row reads the same in all three.
// A builder that knows its own split hands `head` (and `msg`); the rest are split here, at the first
// place the sentence turns: a quoted message, a dash, or the end of its first sentence.

/** @typedef {{ id?: string|number, text?: string, head?: string, msg?: string, sub?: string, cat?: string, commentAlert?: unknown, recap?: unknown, tripReply?: unknown, targetAsk?: unknown, writeup?: unknown, logfocus?: unknown, myvouches?: unknown, vouchfix?: unknown, objreport?: unknown, myreport?: unknown, desk?: unknown, view?: unknown, goto?: unknown, crew?: unknown, crewlog?: unknown, group?: unknown, event?: unknown, area?: unknown, route?: unknown }} NotifRow */
/** @param {unknown} a @returns {{ kind?: string, reportId?: unknown, groupId?: unknown }|null} */
const alertOf = a => (a && typeof a === "object" ? a : null);

/** @type {Array<[string, string]>} */
const KINDS = [
  ["ncf_", "Trip follow-up"], ["nrem", "Trip report reminder"], ["climbrem_", "Upcoming climb"], ["anniv_", "Anniversary"],
  ["evrem_", "Event reminder"], ["evlast_", "Event series"], ["evnew_", "New event"], ["evspot_", "Event spot"],
  ["evmsg_", "Event message"], ["evinv_", "Event invite"], ["connacc_", "Friend request accepted"], ["kudos_", "Kudos"],
  ["kud_", "Kudos"], ["vouchfix_", "Vouch to finish"], ["vouchin_", "Vouch"], ["cjoin_", "Crew"], ["cinvdb_", "Crew invite"],
  ["cjr_", "Crew join request"], ["season_", "Back in season"], ["gjr_", "Group join request"], ["ginv_", "Group invite"],
  ["gdecl_", "Group request"], ["grep_", "Group report"], ["ltag_", "Climb tag"], ["rcp_", "Trip follow-up"],
  ["rpl_", "Trip follow-up"], ["targetask_", "Objective"], ["objlog_", "Objective"], ["condlog_", "Conditions"],
];
/** @type {Record<string, string>} */
const BY_CAT = { requests: "Request", crew: "Crew", objectives: "Objective", conditions: "Conditions", discussion: "Discussion", contributions: "Your edit", groups: "Group" };

/** What a notification is, in a word or two. @param {NotifRow} n */
export function notifKind(n) {
  const id = String((n && n.id) || "");
  const ca = alertOf(n && n.commentAlert);
  if (ca) return ca.kind === "reply" ? "Reply" : ca.kind === "mention" ? "Mention" : "Comment";
  for (const [p, label] of KINDS) if (id.startsWith(p)) return label;
  return (n && n.cat && BY_CAT[n.cat]) || "Notification";
}

/* "Mt. Baker" and "N. Ridge" are not the end of a sentence. */
const ABBR = /(?:^|[\s(“])(?:Mt|Mtn|Mts|St|Pt|Ft|No|Rt|Rd|Dr|Jr|Sr|Pk|vs|[A-Z])$/;
/* A head shorter than this says too little to stand alone ("New event", "A spot opened"): the row keeps the next clause too. */
const MIN_HEAD = 22;

/** Where the sentence first turns, or -1. Returns [index where the head ends, index where the rest starts]. @param {string} t @returns {[number, number]} */
function turn(t) {
  /** @type {Array<[number, number]>} */
  const hits = [];
  const q = t.indexOf(": “"); if (q >= 0) hits.push([q, q + 2]);
  let d = t.indexOf(" — "); while (d >= 0 && d < MIN_HEAD) d = t.indexOf(" — ", d + 1); if (d >= 0) hits.push([d, d + 3]);
  const re = /[.?!]\s+(?=[A-Z“])/g; let m;
  while ((m = re.exec(t))) { if (m.index + 1 < MIN_HEAD) continue; if (m[0][0] === "." && ABBR.test(t.slice(0, m.index))) continue; hits.push([m.index + 1, m.index + m[0].length]); break; }
  if (!hits.length) return [-1, -1];
  return hits.reduce((a, b) => (b[0] < a[0] ? b : a));
}

/** The words on the button that opens what a notification is about. @param {NotifRow} n @param {{ kind: string }|null} target the answer of notifTarget(n) */
export function notifOpenLabel(n, target) {
  if (!target) return null;
  if (target.kind === "profile") return "View profile";
  const ca = alertOf(n.commentAlert);
  if (ca) return ca.reportId ? "Open the trip report" : ca.groupId ? "Open the post" : "Open the discussion";
  if (n.recap) return "Mark your crew";
  if (n.tripReply) return "Tell your side";
  if (n.targetAsk) return "Log it";
  if (n.writeup) return "Write it up";
  if (n.logfocus) return "Open your logbook";
  if (n.myvouches) return "See your vouches";
  if (n.vouchfix) return "Finish the vouch";
  if (n.objreport || n.myreport) return "Open the report";
  if (n.desk) return "Open the Review desk";
  if (n.view === "requests" || n.goto === "requests") return "Open Requests";
  if (n.crew != null || n.crewlog) return "Open the crew";
  if (n.group) return n.event ? "Open the event" : "Open the group";
  if (n.area) return "Open the area";
  if (n.route) return "Open the climb";
  return "Open";
}

/** A notification as a row shows it. @param {NotifRow} n @returns {{ kind: string, head: string, more: string }} */
export function notifParts(n) {
  const text = String((n && n.text) || "").trim(), kind = notifKind(n || {});
  const msg = n && typeof n.msg === "string" ? n.msg.trim() : "";
  if (n && typeof n.head === "string" && n.head.trim()) {
    const head = n.head.trim();
    return { kind, head, more: msg || (text.startsWith(head) ? text.slice(head.length).replace(/^[\s:—·-]+/, "").trim() : "") };
  }
  const [a, b] = turn(text);
  if (a < 0) return { kind, head: text, more: msg };
  const cut = text.slice(b).trim(), rest = cut.charAt(0).toUpperCase() + cut.slice(1);
  /* a quoted message: the full one, when the builder kept it, replaces the clipped quote */
  return { kind, head: text.slice(0, a).trim(), more: msg ? "“" + msg + "”" : rest };
}
