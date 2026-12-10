// "Did you climb it?" — which target days to ask about (owner, 2026-12-09).
//
// A target day that PASSED on a live objective with nothing logged since: ask once, in Notifications.
// The rule lived inline in App and was wrong three times in one day, each time because it read
// something that had not arrived yet. It is a pure function now so it can be driven directly.
//
// It asks only about a day the ACCOUNT holds and this device agrees with. The device's own copy is
// filled first, and a day moved or cleared on another phone must not be asked about; a day picked
// here a moment ago is in the device copy only until its write lands, and cannot have passed.
//
// It does not ask when:
//   - any log of the climb is dated on or after the day (a bail included: you were there), or
//   - any COMPLETED log of the climb exists at all (after Still want it the old day is still stored,
//     and the answer is already on file).
// The callers decide WHEN it may run at all (the logs read, the done list and the account's target
// days must each have answered); this decides what to ask once they have.

// The ticks that are not a completed climb: migration 0616's private.objective_live().
export const NOT_A_COMPLETION = ["Attempt", "Turned around", "Fell", "Hung", "Project", "Conditions"];

// A completed climb: not a bail, and not a scout report (no tick and no stars is an older
// conditions-only report: lib/tripReportRow.js isScoutRow, and 0616).
export function isCompletedTick(tick, stars) {
  return NOT_A_COMPLETION.indexOf(tick || "") < 0 && !(!tick && stars == null);
}

// liveIds: the objectives still live. deviceDays / accountDays: route id -> "YYYY-MM-DD".
// logs: the app's own log entries ({routeId, date, tickType, stars}). rawLogs: the logs read's rows
// ({route_id, date_climbed, tick_type, stars}), which arrive a render before `logs` is hydrated.
// today / since: "YYYY-MM-DD"; a day before `since` is too old to ask about.
export function targetAsks({ liveIds, deviceDays, accountDays, logs, rawLogs, today, since }) {
  const dev = deviceDays || {}, acct = accountDays || {};
  const out = [];
  for (const id of liveIds || []) {
    const d = acct[id] && dev[id] === acct[id] ? acct[id] : null;
    if (!d || d >= today || d < since) continue;
    const local = (logs || []).some((l) => l && l.routeId === id && (String(l.date || "").slice(0, 10) >= d || isCompletedTick(l.tickType, l.stars)));
    const raw = (rawLogs || []).some((x) => x && x.route_id === id && (String(x.date_climbed || "").slice(0, 10) >= d || isCompletedTick(x.tick_type, x.stars)));
    if (local || raw) continue;
    out.push({ routeId: id, day: d });
  }
  return out;
}
