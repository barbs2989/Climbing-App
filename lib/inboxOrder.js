// THE MESSAGES LIST, ORGANISE-FIRST (owner 2026-12-02, grill session: "Messages is for getting a climb
// organised with the people you're going with"). Pure rules, read by lib/Inbox.jsx (the list) and the
// chat screens (the crew plan strip, the direct chat's climb card), so a row and the chat it opens say
// the same thing.
//
//   1. COMING UP is every crew whose climb is still ahead, soonest agreed day first, then the crews still
//      picking a day (newest message first), with the group events you are going to dated among them.
//   2. Everything else -- a crew whose day has gone, every direct chat -- follows, newest message first.
//   3. A crew row says its day and the crew's current step (crewStage, the crew card's own 7 steps);
//      the step is AMBER when it waits on you.
//   4. A direct row names ONE climb: an upcoming crew you are both on, else the last climb shared in the
//      chat, else an objective you share.

// A shared climb arrives as "Check out this route: NAME (grade) · place\n<link ?route=ID>" (App's share
// sheet). The id comes from the link; the name from the loaded route, else the message's own words.
const ROUTE_PARAM = /[?&]route=([^&\s#]+)/;
const SHARED_NAME = /route:\s*(.+?)\s*\(/;
export function sharedRouteOf(thread, routeById) {
  const arr = thread || [];
  for (let i = arr.length - 1; i >= 0; i--) {
    const t = String((arr[i] && arr[i].text) || "");
    const m = ROUTE_PARAM.exec(t);
    if (!m) continue;
    let id;
    try { id = decodeURIComponent(m[1]); } catch (e) { id = m[1]; }
    const r = routeById ? routeById(id) : null;
    const n = SHARED_NAME.exec(t);
    const name = (r && r.name) || (n && n[1]) || null;
    if (name) return { id: id, name: name, route: r || null };
  }
  return null;
}

// Is crew `cr` one this climber is on with climber `otherId` (both confirmed, or the other is the organiser)?
export function crewHas(cr, otherId) {
  const o = String(otherId);
  if (cr && cr._organizerId != null && String(cr._organizerId) === o) return true;
  return ((cr && cr.members) || []).some(function (m) { return m && m.status === "confirmed" && String(m.climberId) === o; });
}

// The ONE climb a direct chat is about (rule 4). `upcoming` is the Coming up crews as
// [{cr, name, agreed}] (soonest first); `shared` is sharedRouteOf(...); `both` a shared objective route.
// Returns {kind:"crew"|"shared"|"both", name, crew?, route?, routeId?, agreed?} or null.
export function dmClimbOf(otherId, upcoming, shared, both) {
  const c = (upcoming || []).find(function (u) { return crewHas(u.cr, otherId); });
  if (c) return { kind: "crew", name: c.name, crew: c.cr, agreed: c.agreed || null, routeId: c.cr.routeId || null };
  if (shared) return { kind: "shared", name: shared.name, route: shared.route, routeId: shared.id };
  if (both) return { kind: "both", name: both.name, route: both, routeId: both.id };
  return null;
}

export function dmClimbLine(x, fmtDate) {
  if (!x) return null;
  if (x.kind === "crew") return "In a crew: " + x.name + (x.agreed ? ", " + fmtDate(x.agreed) : "");
  if (x.kind === "shared") return "Shared: " + x.name;
  return "Both want " + x.name;
}

// What the current step asks of YOU, when it is yours.
const YOURS = { crew: "accept the invite", day: "pick a day", meet: "set the meet-up", climb: "climb", log: "log the climb", vouch: "vouch for your partners" };

// A crew's step line (rule 3): {text, mine}. `stage` is crewStage(crew, ctx). Null when every step is done.
export function crewStepLine(stage) {
  if (!stage || !stage.current) return null;
  const s = stage.steps[stage.index];
  const mine = (s.waitingOn || []).indexOf(0) >= 0;
  if (mine) {
    let what = YOURS[s.key];
    if (s.key === "ready") { const p = (s.parts || []).find(function (q) { return !q.done; }); what = p ? p.label.charAt(0).toLowerCase() + p.label.slice(1) : "get ready"; }
    return { text: "Waiting on you: " + what, mine: true };
  }
  return { text: "Step " + (stage.index + 1) + " of " + stage.steps.length + ": " + s.label, mine: false };
}

// Rule 1 and 2. `items` are {kind:"crew"|"event"|"dm", date (YYYY-MM-DD or null), ts (newest message ms)}.
// Coming up: a crew or event dated today or later, or a crew with no day yet. Returns {soon, rest}.
export function orderInbox(items, today) {
  const soon = [], rest = [];
  (items || []).forEach(function (x) {
    const ahead = x.kind !== "dm" && (x.date ? x.date >= today : x.kind === "crew" && !x.past);
    (ahead ? soon : rest).push(x);
  });
  soon.sort(function (a, b) {
    if (a.date && b.date) return a.date < b.date ? -1 : a.date > b.date ? 1 : (b.ts || 0) - (a.ts || 0);
    if (a.date) return -1;
    if (b.date) return 1;
    return (b.ts || 0) - (a.ts || 0);
  });
  rest.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  return { soon: soon, rest: rest };
}
