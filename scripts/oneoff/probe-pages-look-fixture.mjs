// Sample answers for probe-pages-look.mjs: groups, events, the ranks board, objectives, a custom list, notices.
// Keyed by the table or rpc a request names; a function gets the decoded URL. Made-up climbers and groups, no database.
// Made-up pictures as data: URLs, so nothing is fetched.
const scene = (sky, rock, ridge) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><rect width="800" height="600" fill="${sky}"/><path d="M0 600V420L180 210L300 330L470 90L640 300L800 220V600Z" fill="${rock}"/><path d="M300 600L470 90L520 260L610 600Z" fill="${ridge}"/></svg>`;
const pic = (a, b, c) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(scene(a, b, c));
const PICS = [pic("#8fb6d9", "#5c6670", "#77828d"), pic("#e8b98a", "#4a4f57", "#6a707a"), pic("#b9cbdc", "#6d6a63", "#8b877d"), pic("#2f4a6d", "#394048", "#545c66"), pic("#cfe0ee", "#7b848c", "#9aa3ab")];
// A topo's picture is read from storage, not from a URL in the row: serve this for /storage/v1/object/public/topo-photos/.
export const TOPO_SVG = scene("#8fb6d9", "#5c6670", "#77828d");

// Extra route and area COLUMNS, spread into the sample rows by probe-pages-look.mjs.
export const ROUTE_EXTRA = {
  r1: {
    hazards: ["Polished footholds at the start", "Loose block on the second ledge"],
    watch_out: ["Afternoon sun makes the finger crack greasy"],
    rack_items: [{ item: "cams", sizes: "0.3 to 0.75", qty: 2 }, { item: "cams", sizes: "1 to 3", qty: 1 }, { item: "nuts", sizes: "1 set", qty: 1 }, { item: "quickdraws", qty: 6 }, { item: "alpine draws", qty: 6 }, { item: "slings", sizes: "120 cm", qty: 2 }, { item: "locking carabiners", qty: 4 }, { item: "cordelette", qty: 2 }, { item: "belay device", qty: 1 }, { item: "nut tool", qty: 1 }, { item: "tape", qty: 1 }],
    detailed_rack: "Double the small cams for the finger crack. One number 4 is welcome in the wide finish.",
    rope_type: "Single", rope_length_m: 70, rock: "Granite", fa: "1968", prot_rating: "G", rock_quality: "Excellent", fixed_gear: "Bolted anchors at the top of each pitch.",
    pitch_detail: [{ pitch: 1, grade: "5.8", length_ft: 100, description: "Hand crack up the corner to a ledge with a bolted anchor." }, { pitch: 2, grade: "5.9", length_ft: 110, description: "Thin fingers for the crux, then easier jams." }, { pitch: 3, grade: "5.7", length_ft: 90, description: "Wide crack with good holds on the face." }],
    rappel_detail: [{ n: 1, lengthM: 28, anchor: "Two bolts with rings", station: "On the top ledge, left of the finish.", pull: "Pulls cleanly.", notes: "Lands on the second ledge." }, { n: 2, lengthM: 33, anchor: "Two bolts", station: "Second ledge.", hazards: ["The rope can snag in the wide crack"], pull: "Flick the strands left before pulling." }, { n: 3, lengthM: 30, anchor: "Slung tree", station: "First ledge.", notes: "Ends on the ground beside the corner." }],
    rappels: "Three single-rope rappels down the line of the climb.",
    extra_facts: [{ label: "Belays", value: "Bolted, roomy ledges" }],
  },
  r3: {
    rack_items: [{ item: "cams", sizes: "0.5 to 2", qty: 1 }, { item: "nuts", sizes: "half set", qty: 1 }, { item: "alpine draws", qty: 8 }, { item: "slings", sizes: "240 cm", qty: 3 }, { item: "pickets", qty: 2 }, { item: "locking carabiners", qty: 4 }],
    rope_type: "Single", rope_length_m: 60, prot_rating: "PG", rock_quality: "Good on the crest", fixed_gear: "A few old pins and slung horns.",
    rappel_detail: [{ n: 1, lengthM: 25, anchor: "Slung horn", station: "Below the tower, on the gully side.", pull: "Watch for loose blocks.", hazards: ["Rockfall onto parties below"] }, { n: 2, lengthM: 30, anchor: "Fixed slings on a flake", station: "Head of the gully." }, { n: 3, lengthM: 30, anchor: "Two pins and a nut", station: "On the right wall.", notes: "Ends on snow early in the season." }],
    rappels: "Three single-rope rappels into the gully; late in the season parties add a fourth.",
    rappel_count_note: "Three stations are listed. A fourth appears once the snow drops.",
    permit: "Overnight permit needed, limited in summer.",
    access: { land_manager: "National Forest", permit: "Overnight permit for the upper basin", closures: "Road gated in winter", rules: "Pack out waste above high camp", group_limit: 6, parking_pass: "Day or annual pass at the trailhead", notes: "Apply online or at the ranger station." },
    approach_logistics: { trailhead: "Basin trailhead", trailheadDirection: "Turn off the highway and follow the gravel road nine miles to its end.", trailheadLat: 48.49, trailheadLng: -121.08, trailheadElevFt: 3200, trailheadParking: "Room for about twenty cars", trailheadFacilities: "Vault toilet, no water", trailheadPass: "Recreation pass" },
    approach_variants: [{ name: "Basin trail", primary: true, hours: 4, distMi: 3.5, gainFt: 3200, notes: "A steady climbers' trail to the high camps.", season: "July to September", whyThisWay: "The shortest way with water on the way." }, { name: "North shoulder", hours: 6, distMi: 5.2, gainFt: 3600, notes: "Longer, stays on the crest and avoids the lower creek crossing.", season: "Late season", whyThisWay: "Useful when the creek is high." }],
    bivy: [{ name: "High camp", type: "camp", elev: 6400, capacity: "Room for six small tents on gravel benches.", water: "Snowmelt stream until late August.", permit: "Overnight permit needed.", notes: "Exposed to wind from the west.", nights: [1], why: "It puts the couloir within two hours at first light." }, { name: "Lower meadow", type: "bivy", elev: 5100, capacity: "Two parties.", water: "Creek beside the sites.", notes: "Sheltered and buggy in July." }],
    timing: { approachTimeHrs: 4, climbToStartHrs: 1.5, summitTimeHrs: 6, descentTimeHrs: 5, recommendedStart: "4 AM from camp" },
    seasonal_guidance: { optimalWindow: "Late July to early September", monthBreakdown: { June: { status: "marginal", reason: "Deep snow in the basin." }, July: { status: "good", reason: "Couloir is still continuous snow." }, August: { status: "optimal", reason: "Dry crest and settled weather." }, September: { status: "good", reason: "Cool days, the moat widens." }, October: { status: "risky", reason: "First storms and short days." } } },
    seasonal_hazards: { exposure: "Long stretches of the crest are exposed on both sides.", crevasses: "Small crevasses on the basin snowfield from August.", weather: { typical: "Clear mornings with afternoon cloud.", probability: "Storms build after 2 PM on warm days." } },
    partner_requirements: { experienceLevel: "Comfortable leading alpine rock and moving on steep snow", fitnessSpec: "5,600 ft of gain over two days with an overnight pack", requiredSkills: ["Glacier travel", "Building anchors", "Rappelling"], approachTime: "4 hours" },
    extra_facts: [{ label: "Party size", value: "Two or three" }, { label: "Cell signal", value: "From the crest only" }],
  },
  area_wa: {
    blurb: "Compact granite walls with crack climbing from single pitches to long days.", approach: "Park at the main lot and take the trail beside the tracks for ten minutes.", approach_min: 10,
    parking_lat: 47.821, parking_lng: -121.556, parking_name: "Town Walls lot", parking_note: "Small lot; arrive early on dry weekends.", season_months: [4, 5, 6, 7, 8, 9, 10], rock: "Granite", aspect: "S", elevation_ft: 800,
  },
};

export default function extra({ id, UID, MATE, OTHER, REQ, ymd, area }) {
  const G1 = "00000000-0000-4000-8000-0000000000a1", G2 = "00000000-0000-4000-8000-0000000000a2", G3 = "00000000-0000-4000-8000-0000000000a3", G4 = "00000000-0000-4000-8000-0000000000a4";
  const g = (i, name, blurb, location, disciplines, extra) => ({ id: i, name, blurb, location, region: "Washington", area_id: "wa", lat: 47.82, lng: -121.57, home_area: { name: area.name }, disciplines, accent: "", avatar_url: null, cover_url: null, policy: "open", event_policy: "members", visibility: "public", join_questions: [], rules: [], invite_policy: "members", welcome_text: "", announcement: "", links: [], mod_title: "", created_by: OTHER, created_at: "2026-06-01T00:00:00Z", ...extra });
  const GROUPS = [g(G1, "Index Dawn Patrol", "Early starts at the Town Walls, back by lunch.", "Index, WA", ["trad", "sport"]), g(G2, "Cascade Alpine Starts", "Weekend alpine routes across the range, all paces.", "Seattle, WA", ["alpine", "mountaineering"], { created_by: UID })];
  const MORE = [g(G3, "Leavenworth Boulderers", "Icicle and Tumwater circuits after work.", "Leavenworth, WA", ["bouldering"]), g(G4, "Skagit Ice", "Winter ice when it forms, dry tooling when it does not.", "Mount Vernon, WA", ["ice", "mixed"])];
  const roster = [[G1, OTHER, "owner"], [G1, UID, "member"], [G1, MATE, "member"], [G2, UID, "owner"], [G2, MATE, "moderator"], [G2, REQ, "member"]].map(([group_id, user_id, role]) => ({ group_id, user_id, role, status: "active", invited_by: null }));
  const ev = (n, group_id, title, day, time, location, going) => ({ id: id("e" + n), group_id, host: group_id === G2 ? UID : OTHER, title, event_date: ymd(day), event_time: time, location, descr: "Meet at the lot, split into ropes of two.", capacity: 8, repeat: null, series_id: null, created_at: "2026-12-01T00:00:00Z", area_id: "wa", areas: { name: area.name }, group_event_rsvps: going.map(u => ({ user_id: u, status: "going", promoted_at: null, created_at: "2026-12-02T00:00:00Z" })), group_event_invites: [] });
  const EVENTS = [ev(1, G1, "Lower Wall laps", 3, "06:30", "Index Town Walls lot", [UID, OTHER, MATE]), ev(2, G2, "Mount Baker ski-mountaineering day", 9, "04:00", "Heliotrope Ridge trailhead", [MATE, REQ]), ev(3, G1, "Rack swap and coffee", 16, "09:00", "Index General Store", [OTHER])];
  const who = [[UID, true, "Robin Calder", "robincalder", "Leavenworth, WA", 37, 31, 41200, 13], [MATE, false, "River Walker", "riverwalker", "Seattle, WA", 52, 44, 58800, 21], [OTHER, false, "Morgan Hill", "morganhill", "Index, WA", 61, 49, 36100, 34], [REQ, false, "Dana Whitfield", "danaw", "Leavenworth, WA", 28, 24, 30400, 9], [id("c1"), false, "Ash Okafor", "ashok", "Bellingham, WA", 45, 38, 47900, 17], [id("c2"), false, "Jules Tran", "julest", "Tacoma, WA", 19, 17, 15200, 6], [id("c3"), false, "Sam Ortega", "samo", "Wenatchee, WA", 33, 27, 29800, 11], [id("c4"), false, "Kit Lindqvist", "kitl", "Seattle, WA", 24, 20, 22100, 8]];
  const BOARD = who.map(([user_id, is_me, name, username, location, logged, daysYr, vertYr, sends], i) => ({ user_id, is_me, name, username, show_name: true, avatar: null, location, disciplines: ["trad", "alpine"], dist_mi: 10 + i * 9, no_origin: false, vouches: i % 3, contribs: 4 + i * 3, stats: { all: { logged, daysYr, vertYr, daysMo: Math.round(daysYr / 9), vertMo: Math.round(vertYr / 10), sendsMo: Math.round(sends / 5), classics: 2 + i, sends: { all: { life: sends * 3, yr: sends } }, points: { all: sends * 40 }, onsights: { all: { life: sends, yr: Math.round(sends / 2) } }, peaks: { life: 10 + i * 4, yr: 3 + i }, by: {} } } }));
  const notice = (n, kind, title, body, days) => ({ id: id("n" + n), kind, title, body, link: null, created_at: new Date(Date.now() - days * 864e5).toISOString(), read_at: null });

  // ── route, area and profile pages ─────────────────────────────────────────
  const C1 = id("c1"), NOW = Date.now(), ago = d => new Date(NOW - d * 864e5).toISOString();
  const eq = (u, col, v) => new RegExp("[?&]" + col.replace(/[>-]/g, "\\$&") + "=eq\\." + v + "(&|$)").test(u);
  const args = q => { try { return JSON.parse(q.postData() || "{}") || {}; } catch { return {}; } };
  const which = u => ["r1", "r3"].find(r => u.includes("=eq." + r + "&") || u.endsWith("=eq." + r));
  const NAMES = { [UID]: "Robin Calder", [MATE]: "River Walker", [OTHER]: "Morgan Hill", [REQ]: "Dana Whitfield" };

  const photoRow = (n, route_id, who, i, caption, pitch) => ({ id: id(n), route_id, area_id: null, kind: "photo", field: null, status: "approved", contributor: who, created_at: ago(20 + i), value: { url: PICS[i], alt: caption, caption, pitch } });
  const CONTRIBS = [
    photoRow("31", "r1", MATE, 0, "The corner from the ground", 1), photoRow("32", "r1", OTHER, 1, "Evening light on the crux pitch", 2), photoRow("33", "r1", UID, 2, "Top ledge and anchor", 3), photoRow("34", "r1", REQ, 4, "The whole wall from the road"),
    photoRow("35", "r3", OTHER, 3, "The ridge at first light"), photoRow("36", "r3", MATE, 0, "High camp under the notch"), photoRow("37", "r3", UID, 4, "Passing the tower", 4),
  ];

  const report = (n, route_id, user_id, days, stars, tick, notes, extra) => ({ id: id(n), route_id, user_id, trip_report_visibility: "public", stars, cond_tags: ["Dry"], date_climbed: ymd(-days), discipline: route_id === "r3" ? "alpine" : "trad", tick_type: tick, summited: true, notes, photos: [], beta: null, gear_beta: null, outcome_reasons: [], party_size: 2, created_at: ago(days), ...extra });
  const REPORTS = [
    report("91", "r1", MATE, 4, 4, "Redpoint", "Dry and grippy before noon. The finger crack took small cams better than nuts.", { cond_tags: ["Dry", "Great rock"], photos: [{ url: PICS[0], alt: "The corner" }], car_to_car_minutes: 210, crowd_level: "Quiet", grade_feel: "right", beta: "Extend the first piece to keep the rope out of the corner.", gear_beta: "Bring a second number 0.5." }),
    report("92", "r1", OTHER, 12, 3, "Flash", "Seepage in the bottom ten feet after the rain, fine above. We waited an hour for the party ahead.", { cond_tags: ["Wet", "Crowded"], crowd_level: "Busy" }),
    report("93", "r1", REQ, 33, 5, "Onsight", "Best pitch of the season. Cool morning and nobody else on the wall.", { cond_tags: ["Dry"] }),
    report("94", "r3", OTHER, 6, 5, "Summit", "Couloir was firm at 5 AM and soft by ten. The moat needed a wide step on the right side.", { cond_tags: ["Good snow", "Cold start"], car_to_car_minutes: 900, snow_condition: "Firm in the morning", approach_minutes: 250, climb_minutes: 360, descent_minutes: 300, rappel_count: 3, rappel_longest_m: 30, rappel_rope: "Single 60 m", nights_out: 1, camp_names: ["High camp"] }),
    report("95", "r3", MATE, 19, 4, "Summit", "Loose rock in the lower gully, so we climbed close together. The crest itself is excellent.", { cond_tags: ["Loose rock", "Windy"], photos: [{ url: PICS[3], alt: "The crest" }], trail_condition: "Clear", bug_pressure: "Light", water_level: "Flowing at camp" }),
  ];

  // Recorded tracks, joined to reports 91 and 92 by id (third pass): [lat, lng, feet, seconds].
  const line = k => Array.from({ length: 24 }, (_, i) => [47.82 + i * 0.0004 * k, -121.57 + Math.sin(i / 3) * 0.0006, 800 + i * 30, i * 300]);
  const TRACKS = [["91", MATE, 4, 210, 1], ["92", OTHER, 12, 260, -1]].map(([n, user_id, days, c2c, k]) => ({ id: id(n), route_id: "r1", user_id, date_climbed: ymd(-days), car_to_car_minutes: c2c, gpx_track: { pts: line(k) } }));

  const person = (uid, name, username, location, grade, extra) => ({ id: uid, name, username, avatar: null, bio: "Looking for steady partners for weekends.", location, disciplines: ["trad", "alpine"], sport_grade: "5.10b", trad_grade: grade, boulder_grade: "V3", show_name: true, resume_public: true, availability: [], avail_week: [], hiking_speed_ft_hr: 1500, dist_mi: 24, free_from: null, free_to: null, ...extra });
  const PARTNERS = [person(MATE, "River Walker", "riverwalker", "Seattle, WA", "5.9"), person(OTHER, "Morgan Hill", "morganhill", "Index, WA", "5.10c", { dist_mi: 6, free_from: ymd(2), free_to: ymd(9) }), person(C1, "Ash Okafor", "ashok", "Bellingham, WA", "5.10a", { dist_mi: 61 })];

  // Listings and counts are keyed by the climbers asked about.
  const PAREAS = [[MATE, "wa", "Index Town Walls", ["trad"]], [OTHER, "wa", "Index Town Walls", ["trad", "sport"]], [C1, "pk", "Sample Peak", ["alpine"]]].map(([user_id, area_id, area_name, disciplines]) => ({ user_id, area_id, area_name, area_type: area_id === "pk" ? "peak" : "crag", area_path: "usa.washington." + area_id, disciplines, free_from: null, free_to: null, note: "Weekends work best." }));

  const link = { id: id("a7"), name: "Sample Peak and East Horn", region: "Washington", route_ids: ["r3"], legs: [{ route_id: "r3", peak: "Sample Peak", route: "West Ridge" }, { route_id: null, peak: "East Horn", route: "South Face", connect: "Drop to the saddle and cross the talus for about forty minutes." }], duration: "Two days", how: "Climb the ridge first while the couloir is frozen, then carry over to the horn in the afternoon.", descent: "Come down the south gully from the horn and pick up the basin trail below camp.", logistics: "Leave the overnight gear at high camp and collect it on the way out." };

  const vouch = (n, from_id, to_id, reason, routeId, name, days) => ({ id: id(n), from_id, to_id, reason, created_at: ago(days), updated_at: ago(days), hidden: false, climb_route_id: routeId, climb_area_id: routeId === "r3" ? "pk" : "wa", climb_name: name, climb_month: ymd(-days).slice(0, 7) + "-01" });
  const VOUCHES = [vouch("51", MATE, UID, "Calm on lead and careful with anchors. I would climb with Robin again any weekend.", "r1", "Godzilla", 40), vouch("52", OTHER, UID, "Showed up early, kept a steady pace and made good calls on the way down.", "r3", "West Ridge", 110), vouch("53", UID, MATE, "Great partner on long days, always checks the knots.", "r2", "Princely Ambitions", 70), vouch("54", OTHER, MATE, "Patient belayer and good company.", "r1", "Godzilla", 130)];

  const dm = (n, from, to, body, days, read) => ({ id: id(n), sender_id: from, recipient_id: to, body, image_url: null, video_path: null, read, moderation: "visible", created_at: ago(days), sender: { id: from, name: NAMES[from], username: null, show_name: true, avatar: null } });
  const DMS = [dm("61", UID, MATE, "Are you still up for Godzilla on Saturday?", 2, true), dm("62", MATE, UID, "Yes. I can bring the doubles and a 70m rope.", 1.9, true), dm("63", OTHER, UID, "The upper road is open again if you want the ridge.", 0.2, false)];

  const TOPO_LINE = { id: id("71"), topo_id: id("70"), route_id: "r1", points: [{ x: 58, y: 92 }, { x: 57, y: 70 }, { x: 60, y: 48 }, { x: 59, y: 18 }], variants: [], moderation: "visible", created_by: OTHER, created_at: ago(50), routes: { name: "Godzilla" } };
  const TOPO = { id: id("70"), route_id: "r1", area_id: "wa", storage_path: "probe/wall.svg", alt: "The wall with the line drawn on it", caption: "The line follows the big corner.", moderation: "visible", area_photo: false, created_by: OTHER, created_at: ago(50), topo_lines: [TOPO_LINE] };

  const AREA_PHOTOS = [[0, "The corner from the ground", "r1", "Godzilla"], [1, "Evening light", "r1", "Godzilla"], [2, "Top ledge", "r2", "Princely Ambitions"], [4, "The wall from the road", null, null]].map(([i, caption, route_id, route_name], n) => ({ id: id("8" + n), url: PICS[i], alt: caption, caption, route_id, route_name, area_id: "wa", area_name: area.name, created_at: ago(10 + n), mine: false }));
  const grades = [["trad", 7, 1], ["trad", 8, 3], ["trad", 9, 6], ["trad", 10, 4], ["trad", 11, 2], ["sport", 10, 3], ["sport", 11, 5], ["sport", 12, 2]];

  const routePage = {
    contributions: u => {
      if (/kind=eq\.pair/.test(u)) return [];
      if (eq(u, "area_id", "wa")) return [];
      const r = which(u);
      return r && /route_id=eq/.test(u) ? CONTRIBS.filter(c => c.route_id === r) : undefined;
    },
    climb_logs: u => {
      if (/user_id=eq\./.test(u)) return undefined;
      const r = which(u);
      if (r && /route_id=eq/.test(u)) return /gpx_track=not/.test(u) ? TRACKS.filter(x => x.route_id === r) : REPORTS.filter(x => x.route_id === r);
      if (/[?&]id=in\./.test(u)) { const rows = REPORTS.filter(x => u.includes(x.id)); return rows.length ? rows : undefined; }
      return undefined;
    },
    topos: u => eq(u, "route_id", "r1") || (/[?&]id=in\./.test(u) && u.includes(TOPO.id)) || eq(u, "area_id", "wa") ? [TOPO] : [],
    topo_lines: u => eq(u, "route_id", "r1") ? [{ topo_id: TOPO.id }] : [],
    "rpc/route_stats": (u, q) => { const r = args(q).p_route; if (r !== "r1" && r !== "r3") return undefined; return { views_total: 1840, views_30d: 132, views_since: ymd(-200), climbs: 64, climbers: 47, sends: 51, senders: 39, climbers_12m: 28, senders_12m: 23, last_climbed: ymd(-4), objectives: 19, star_counts: [1, 2, 8, 21, 17], sends_by_month: [0, 0, 1, 2, 5, 9, 14, 11, 7, 2, 0, 0], tick_counts: r === "r3" ? { Summit: 44, "Turned around": 8 } : { Redpoint: 22, Onsight: 11, Flash: 7, Follow: 18, Attempt: 6 }, summit_answers: r === "r3" ? 52 : 0, summits: r === "r3" ? 44 : 0, turnback_reasons: r === "r3" ? { Weather: 4, Time: 3, Conditions: 2 } : {}, c2c_n: 9, c2c_median_min: r === "r3" ? 960 : 195, party_n: 24, party_median: 2, grade_feel: { soft: 3, right: 28, stiff: 9 }, grade_votes: r === "r3" ? { "5.6": 14, "5.7": 3 } : { "5.9": 18, "5.10a": 6, "5.8": 2 } }; },
    "rpc/route_star_summary": [{ stars: 4.1, raters: 49 }],
    "rpc/route_hazard_votes": (u, q) => args(q).p_route === "r3" ? [{ hazard_label: "Loose rock in the couloir", still: 7, gone: 1, mine: null }, { hazard_label: "Moat at the couloir base late season", still: 3, gone: 2, mine: null }] : [{ hazard_label: "Polished footholds at the start", still: 5, gone: 0, mine: null }, { hazard_label: "Loose block on the second ledge", still: 2, gone: 4, mine: null }],
    "rpc/route_difficulty_votes": (u, q) => (args(q).p_route === "r3" ? [["physical", 4], ["technical", 2], ["exposure", 5], ["commitment", 4], ["routefinding", 3]] : [["prot_good", 4], ["gear_good", 4], ["technical", 3], ["sustained", 3], ["strenuous", 2]]).map(([axis, rating]) => ({ axis, rating, n: 6, mine: false })),
    "rpc/route_base_spots": (u, q) => args(q).p_route_id === "r3" ? [{ lat: 48.5065, lng: -121.0635, n: 4, mine: false, spread_m: 18, confirmed: true }] : [],
    "rpc/route_private_conditions": [],
    "rpc/route_logged_with": (u, q) => args(q).p_route_id === "r3" ? [{ route_id: "r2", climbers: 3 }] : [],
    route_link_ups: u => /cs\.\{"?r3"?\}/.test(u) ? [link] : [],
    route_pairs: u => eq(u, "route_a", "r3") ? [{ route_a: "r3", route_b: "r1", note: "A short crag day on the drive home, on the same rack." }] : [],
    "rpc/partners_in_area": (u, q) => { const a = args(q).p_area_id; if (a !== "wa" && a !== "pk") return []; return PARTNERS.map(p => ({ ...p, listed_area_ids: [a], listed_area_names: [a === "wa" ? area.name : "Sample Peak"], listed_area_paths: ["usa.washington." + a], listed_disciplines: [a === "wa" ? "trad" : "alpine"], listed_above: false })); },
    "rpc/partners_by_objective": (u, q) => { const b = args(q), r = (b.p_route_ids || []).find(x => x === "r1" || x === "r3") || (b.p_area_id === "pk" ? "r3" : "r1"); return PARTNERS.map((p, i) => ({ ...p, shared_route_ids: [r], shared_count: 1, listed: i === 0, listing_note: i === 0 ? "Free most weekends next month." : null, saved: true })); },
    "rpc/partner_signals": (u, q) => (args(q).p_ids || []).map((x, i) => ({ id: x, level: ["Intermediate", "Advanced", "Intermediate"][i % 3], climbing_since: 2015 + i })),
    "rpc/area_warnings_at": (u, q) => args(q).p_area_id === "wa" ? [{ id: id("a1"), area_id: "wa", area_name: area.name, kind: "nesting", text: "Falcons are nesting on the left side of the Lower Wall. Please stay off the two leftmost cracks.", starts: ymd(-20), ends: ymd(40), created_at: ago(20) }] : [],
    "rpc/area_top_contributors": [{ contributor: OTHER, n: 64 }, { contributor: MATE, n: 37 }, { contributor: UID, n: 12 }],

    "rpc/area_latest_reports": (u, q) => { if (args(q).aid !== "wa") return undefined; const rows = REPORTS.filter(x => x.route_id === "r1"); return { latest: rows.map(x => x.id), latest_refs: rows.map(x => ({ id: x.id, route_id: x.route_id, user_id: x.user_id, discipline: "trad", kind: "report" })), recent_tags: rows.map(x => x.cond_tags), total: rows.length, total_all: rows.length, discs: { trad: rows.length } }; },
    "rpc/area_classics": (u, q) => ["wa", "skykomish", "castle"].includes(args(q).p_area_id) ? [["r1", "Godzilla", "5.9", 3, 3.6], ["r2", "Princely Ambitions", "5.9", 2, 3.2]].map(([rid, name, grade, pitches, stars]) => ({ id: rid, name, area_id: "wa", area_name: area.name, grade, grade_system: "yds", rock_grade: null, ice_grade: null, alpine_grade: null, commitment: null, discipline: "trad", pitches, stars, guide_stars: 3, classic: true, total: 2 })) : [],
    "rpc/area_climb_stats": (u, q) => ["wa", "skykomish", "castle"].includes(args(q).aid) ? { total: 26, graded: 26, by_disc: [{ disc: "trad", n: 16 }, { disc: "sport", n: 10 }], by_grade: grades.map(([, bucket, n]) => ({ sys: "yds", bucket, n })), by_grade_disc: grades.map(([disc, bucket, n]) => ({ disc, sys: "yds", bucket, n })) } : undefined,
    "rpc/area_photos": (u, q) => args(q).p_area_id === "wa" ? { place: true, photos: AREA_PHOTOS } : { place: false, photos: [] },
    "rpc/partner_area_counts": (u, q) => (args(q).p_area_ids || []).filter(a => a === "wa" || a === "pk").map(area_id => ({ area_id, listed_count: area_id === "wa" ? 12 : 4 })),
    "rpc/area_children_disc_counts": {},

    "rpc/user_top_contributor_areas": (u, q) => args(q).p_uid === UID ? [{ area_id: "wa", name: area.name }] : [],
    "rpc/reliability_of_users": (u, q) => (args(q).p_ids || []).map(x => ({ id: x, trips: 8, on_time: 7, late: 1, cancelled_early: 0, cancelled_late: 0, no_show: 0 })),
    "rpc/vouchable_among": (u, q) => (args(q).p_ids || []).filter(x => x === MATE || x === OTHER),
    "rpc/objectives_of_user": [{ route_id: "r1", created_at: ago(30) }, { route_id: "r3", created_at: ago(12) }],
    "rpc/partner_areas_of_users": (u, q) => PAREAS.filter(p => (args(q).p_ids || []).includes(p.user_id)),
    "rpc/vouches_about": (u, q) => VOUCHES.filter(v => v.to_id === args(q).p_user),
    "rpc/vouches_given": VOUCHES.filter(v => v.from_id === UID).map(v => ({ id: v.id, to_id: v.to_id, reason: v.reason, created_at: v.created_at, updated_at: v.updated_at, needs_climb: false, removed: false, held: false, log_id: null, trip_crew: null, trip_date: null, climb_route_id: v.climb_route_id, climb_area_id: v.climb_area_id, climb_name: v.climb_name, climb_on: v.climb_month })),
    climber_resumes: u => [[UID, "Weekend alpine climber, steady on 5.9 rock"], [MATE, "Long days, early starts"]].filter(([x]) => eq(u, "user_id", x)).map(([, headline]) => ({ headline, courses: [{ name: "Wilderness First Aid", org: "Local mountain club", date: "2025-04" }, { name: "Avalanche Level 1", org: "Regional avalanche school", date: "2024-01" }, { name: "Crevasse rescue weekend", org: "Local mountain club", date: "2023-06" }], climbs: [{ date: "2023-08-12", name: "Granite Spire, East Face", area: "Sawtooth Range", grade: "5.8", disc: "alpine", role: "Led" }, { date: "2022-07-03", name: "North Glacier walk-up", area: "Cascade Range", grade: "Class 3", disc: "mountaineering", role: "Summit" }], conditioning: "Two hill days a week with a loaded pack, gym on Thursdays.", hidden_logs: [] })),
    kudos: u => eq(u, "giver", UID) ? [] : [{ id: id("b1"), giver: MATE, climb_log_id: "00000000-0000-4000-8000-100000000000", route_name: "Standard Route", created_at: ago(1) }, { id: id("b2"), giver: OTHER, climb_log_id: "00000000-0000-4000-8000-100000000000", route_name: "Standard Route", created_at: ago(2) }],
    messages: u => { const other = [MATE, OTHER, REQ].find(x => u.includes("recipient_id.eq." + x)); const rows = other ? DMS.filter(m => m.sender_id === other || m.recipient_id === other) : DMS; return rows.slice().reverse(); },
  };
  // Third pass: two listed places (Your places needs two), and one past trip to report on and to answer.
  const CREW4 = id("d4"), listing = (n, area_id, name, area_type) => ({ id: id(n), area_id, disciplines: ["trad"], free_from: null, free_to: null, note: null, created_at: ago(30), areas: { name, area_type, path: "usa.washington." + area_id } });
  const trips = {
    partner_areas: (u, q) => q.method() === "GET" && eq(u, "user_id", UID) ? [listing("c5", "wa", area.name, "crag"), listing("c6", "pk", "Sample Peak", "peak")] : undefined,
    "rpc/my_trip_recaps": [{ crew_id: CREW4, trip_date: ymd(-6), place: null }],
    "rpc/crew_recap": (u, q) => args(q).p_crew === CREW4 ? [MATE, OTHER].map((about_id, i) => ({ about_id, trip_date: ymd(-6), is_open: true, departed: i === 1, my_outcome: null, their_reply: null, their_note: null })) : [],
    "rpc/my_trip_reports_about_me": [{ id: id("c7"), crew_id: CREW4, reporter_id: MATE, trip_date: ymd(-6), outcome: "late", updated_at: ago(1), reply: null, note: null }],
  };
  return {
    ...routePage, ...trips,
    groups: u => { const rows = [...GROUPS, ...MORE].filter(x => u.includes(x.id)); return rows.length ? rows : GROUPS; },
    group_members: u => /status=eq\.invited/.test(u) ? [] : /user_id=eq\./.test(u) && !/group_id=in/.test(u) ? [{ group_id: G1 }, { group_id: G2 }] : roster.filter(m => u.includes(m.group_id)),
    "rpc/group_member_counts": [{ group_id: G1, member_count: 48 }, { group_id: G2, member_count: 212 }, { group_id: G3, member_count: 96 }, { group_id: G4, member_count: 31 }],
    group_events: u => EVENTS.filter(e => u.includes(e.group_id)),
    "rpc/discover_groups": MORE.map((x, i) => ({ ...x, area_name: area.name, member_count: [96, 31][i], my_status: null, total_count: 2 })),
    "rpc/leaderboard": BOARD,
    objectives: [{ route_id: "r1", created_at: "2026-11-01T00:00:00Z" }, { route_id: "r2", created_at: "2026-11-02T00:00:00Z" }],
    user_lists: [{ id: id("l1"), name: "Index weekend", icon: null, description: "Two days on the Lower Wall.", route_ids: ["r1", "r2"], shared: false, created_at: "2026-11-10T00:00:00Z" }],
    saved_areas: [{ area_id: "wa", created_at: "2026-11-01T00:00:00Z" }],
    objective_target_days: [{ route_id: "r1", target_day: ymd(30) }],
    user_notices: [notice(1, "info", "River Walker vouched for you", "Climbed Princely Ambitions with you on Dec 12.", 1), notice(2, "info", "Your edit to Godzilla was approved", "The approach now shows your correction.", 3)],
  };
}
