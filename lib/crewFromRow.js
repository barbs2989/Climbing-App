// lib/crewFromRow.js — a crew as the database stores it (a row of `crews` with its members, days, votes and filings)
// turned into the crew the screens draw.
//
// Three things change on the way. YOU are climber 0 on screen and your own uuid in the database, everywhere an id
// appears. What the database keeps on each MEMBER's row (gear claims, counts, wants) is gathered into one list for the
// crew. And a blank column becomes the value the screens expect.
//
// Pure: a row and your id in, a crew out. Moved out of App (ClimbMatch.jsx) on 2026-12-26; how a freshly read crew
// joins the ones on screen is lib/mergeStoredCrews.js.

/**
 * @param {any} row
 * @param {string} uid  your id
 * @returns {any}
 */
export default function crewFromRow(row, uid) {
  const onScreen = function (id) { return id === uid ? 0 : id; };
  const rows = row.crew_members || [];
  const mine = rows.find(function (m) { return m.user_id === uid; });

  const members = rows.map(function (m) {
    return { climberId: onScreen(m.user_id), status: m.status || "invited", note: m.note || "", since: m.joined_at || null, confirmedAt: m.confirmed_at || null };
  });
  const withYou = mine ? members : [{ climberId: 0, status: "confirmed", note: "" }].concat(members);

  /* THE DAYS. dayAcks: who can make each day. dayRanks: where each of them put it in their order (0483), 1 first. */
  const dayAcks = {}, dayRanks = {};
  (row.crew_day_acks || []).forEach(function (a) {
    if (!a || !a.date) return;
    const who = onScreen(a.user_id);
    (dayAcks[a.date] = dayAcks[a.date] || []).push(who);
    if (a.rank > 0) (dayRanks[a.date] = dayRanks[a.date] || {})[who] = a.rank;
  });
  const dateProposers = {};
  Object.keys(row.date_proposers || {}).forEach(function (day) { dateProposers[day] = onScreen(row.date_proposers[day]); });

  /* Who agrees each member should leave (0590). The database hides the votes about yourself. */
  const removeVotes = {};
  (row.crew_removal_votes || []).forEach(function (v) {
    if (!v || !v.target_id) return;
    const target = onScreen(v.target_id);
    (removeVotes[target] = removeVotes[target] || []).push(onScreen(v.voter_id));
  });

  /* Yours alone, both of these. A crewmate's float-plan filing can be read (as the Privacy Policy says) but no screen
     shows it; past_state files the crew away for you and nobody else (0370). */
  const filing = (row.crew_float_filings || []).find(function (f) { return f && f.user_id === uid; });
  const pastState = ((row.crew_past_state || [])[0] || {}).state;

  return Object.assign({
    id: "db_" + row.id,
    _dbId: row.id,
    _organizerId: onScreen(row.created_by),
    _myStatus: mine && mine.status || "confirmed",
    routeId: row.route_id,
    areaId: row.area_id || null, /* a crew is for a climb, or for a session at an area (0302) */
    discipline: row.discipline || null,
    members: withYou,
    removeVotes: removeVotes,
    cap: row.cap == null ? 4 : row.cap, /* 0 is a real size: "no limit" (0499) */
    private: !!row.private,
    openNote: row.open_note || "",
    shareToken: row.share_token || null,
    shareOn: row.share_on !== false,
    acks: [],
    dates: row.dates || [],
    dayAcks: dayAcks,
    dayRanks: dayRanks,
    dateAcks: [],
    dateProposers: dateProposers,
    date: row.agreed_date || null,
    dateForced: !!row.date_forced, /* the organizer picked it */
    dateAuto: !!row.date_auto, /* the database settled it from everyone's ticks (0560) */
    meetPlace: row.meet_place || "",
    meetTime: row.meet_time || "",
    meetLat: row.meet_lat == null ? null : Number(row.meet_lat),
    meetLng: row.meet_lng == null ? null : Number(row.meet_lng),
    floatPlan: row.float_plan || null,
    myFloatFiling: filing ? { filedAt: filing.filed_at, returnBy: filing.return_by || null } : null,
    itinerary: row.itinerary || null,
    itineraryBy: row.itinerary_by ? onScreen(row.itinerary_by) : null,
    archived: pastState === "archived",
    cleared: pastState === "cleared",
  }, sharedGear(rows, mine, onScreen));
}

/* THE GEAR LIST. The same item typed with other capitals is one item (0289 matches the same way): the first spelling
   a member added is the one shown, and every claim, count and want is filed under it. */
function sharedGear(rows, mine, onScreen) {
  const spelling = Object.create(null), extras = [];
  rows.forEach(function (m) {
    (m.gear_extras || []).forEach(function (item) {
      const key = String(item).toLowerCase();
      if (key in spelling) return;
      spelling[key] = item;
      extras.push(item);
    });
  });
  const asShown = function (item) { return spelling[String(item).toLowerCase()] || item; };

  const claims = {}, counts = {}, wanted = {};
  rows.forEach(function (m) {
    const who = onScreen(m.user_id);
    const claimed = (m.gear_claims || []).map(function (item) { return String(item).toLowerCase(); });
    (m.gear_claims || []).forEach(function (item) {
      const list = claims[asShown(item)] = claims[asShown(item)] || [];
      if (list.indexOf(who) < 0) list.push(who);
    });
    /* How many each climber brings (0328): kept only above one, and only for something they claimed. */
    Object.keys(m.gear_counts || {}).forEach(function (key) {
      const n = Number(m.gear_counts[key]);
      if (n > 1 && claimed.indexOf(key) >= 0) (counts[asShown(key)] = counts[asShown(key)] || {})[who] = n;
    });
    /* How many the crew wants: the largest number anyone asked for. */
    Object.keys(m.gear_wanted || {}).forEach(function (key) {
      const n = Number(m.gear_wanted[key]);
      if (n > 0 && !(wanted[asShown(key)] >= n)) wanted[asShown(key)] = n;
    });
  });

  return { gearClaims: claims, gearExtras: extras, _myGearExtras: (mine && mine.gear_extras || []).map(asShown), gearCounts: counts, gearWanted: wanted };
}
