// THE SYSTEM MAP'S PARTS — what the Review desk's System map draws, and what the agent team watches.
//
// Owner, 2026-12-26: "a chart that shows how everything interacts within the app so that i can tell if there's
// problems with things ... it needs to cover everything in the app". So this file does not describe the app from
// memory: it NAMES the parts (a screen, a piece of app code, a job, a group of tables, an outside service) and says
// which files, tables, functions, schedules and hosts belong to each. `scripts/build-system-map.mjs` then reads the
// code and
//   * works out the LINES (which screen imports which code, which code reads which table or calls which function);
//   * FAILS (`npm run check:system-map`, in the build) when anything in the app belongs to no part: a new table, a
//     new lib/db-*.js file, a new background function, a new schedule, a new workflow, a new outside host, a new
//     tab, or a component no screen reaches. Add it to a part below (`npm run system:map` prints the map as it stands).
//
// What can only be DECLARED, and why:
//   * `viaApp` on a screen: App (ClimbMatch.jsx) holds most reads and hands them down as props, so an import graph
//     cannot see which screen uses them. The build check still holds these to the code: every code part App imports
//     from must be claimed by a screen, and a screen may only claim a part App really imports from.
//   * `needs` on any part: a dependency no import shows (the database calling a background function, a job that
//     only exists as a launchd service on the owner's Mac).
//
// `agent` is the specialist of the team that owns a fault starting there (scripts/system-team/): screens, database,
// jobs, services, release.

const c = (name) => "src/components/" + name + ".tsx";
const l = (name) => "lib/" + name + ".jsx";

/** Files that ARE the frame every screen runs inside. Drawn as one part, never traversed from a screen. */
export const FRAME_FILES = ["main.jsx", "ClimbMatch.jsx", "ClimbMatchCore.jsx", "AppErrorBoundary.jsx", "EnrichmentPanels.jsx", "enrichment-db.js"];

export const PARTS = [
  // ── screens: what a climber opens ───────────────────────────────────────────────────────────────
  { id: "s_home", col: "screen", group: "Screens", agent: "screens", label: "Home", about: "The greeting, your next climb, what is waiting on you, the setup checklist and short ways into the rest of the app.",
    tabs: ["today"], roots: [c("TodayTab")], viaApp: ["c_crews", "c_logs", "c_social", "c_contributions", "c_partners"] },
  { id: "s_notifs", col: "screen", group: "Screens", agent: "screens", label: "Notifications", about: "The bell's list, and the ask to allow phone notifications.",
    roots: [l("NotifPanel"), c("PushAskCard"), c("NotifMore"), c("NotifWhen")], viaApp: ["c_comments", "c_moderation", "c_profile", "c_partners", "c_crews", "c_live", "c_push"] },
  { id: "s_climbs", col: "screen", group: "Screens", agent: "screens", label: "Climbs and areas", about: "The area browser, an area's page, place search, filters, saved and downloaded areas.",
    tabs: ["routes"], roots: [c("RoutesTab"), l("DbAreaBrowser"), c("AreaTree"), c("ManageAreasSheet"), c("DownloadedSearch"), c("YourPlacesPage"), l("SaveMapOffline")], viaApp: ["c_catalog", "c_crews"] },
  { id: "s_route", col: "screen", group: "Screens", agent: "screens", label: "Route page", about: "A climb's header and its Save, Rate, Share and Log buttons; it holds the seven tabs below.",
    screenKeys: ["route"], roots: ["RouteDetail.jsx", c("RouteShareSheet"), c("RateClimbPanel")], viaApp: ["c_catalog", "c_logs", "c_lists", "c_moderation"] },
  { id: "s_r_overview", col: "screen", group: "Screens", agent: "screens", label: "Route: Overview", about: "What the climb is and asks of you, how hard climbers found it, what it looks like, and what is nearby.",
    routeTabs: ["overview"], roots: [c("RouteOverviewTab"), c("ApproachPicker"), c("RoutePhotoLightbox")], viaApp: ["c_catalog", "c_contributions"] },
  { id: "s_r_planner", col: "screen", group: "Screens", agent: "screens", label: "Route: Planner", about: "Reads Plan on screen. The drive and parking, the rules, the map, the walk in, the climb section by section, the way down, the gear, the times, camping and your itinerary.",
    routeTabs: ["planner"], roots: [c("RoutePlanTab")], viaApp: ["c_catalog", "c_lists"] },
  { id: "s_r_forecast", col: "screen", group: "Screens", agent: "screens", label: "Route: Conditions", about: "The conditions score or flags, the forecast, aspect and sun, season and rock.",
    routeTabs: ["forecast"], roots: [c("ConditionsScoreCard"), l("AlpineConditionsCard"), c("WeatherPanel"), c("ForecastBox"), c("ForecastModels"), c("HourByHour"), c("SeasonSection"), c("AspectSunPanel"), c("TypicalConditions"), c("AvalancheSection"), c("SnowSection"), c("SnowfallSection"), c("StreamsSection"), c("AirSection"), c("SunShadeSection"), l("CondPrefs")], viaApp: ["c_profile", "c_logs"] },
  { id: "s_r_reports", col: "screen", group: "Screens", agent: "screens", label: "Route: Reports", about: "What climbers reported: the consensus, hazards, road reports and the trip report list.",
    routeTabs: ["conditions"], roots: [c("RouteReportsTab")], viaApp: ["c_logs", "c_contributions"] },
  { id: "s_r_safety", col: "screen", group: "Screens", agent: "screens", label: "Route: Safety", about: "What could hurt you on this climb, who to call, whether a phone works there, fires nearby, and the float plan.",
    routeTabs: ["safety"], roots: [c("RouteSafetyTab"), l("SafetyTab")], viaApp: ["c_catalog"], needs: ["c_fire"], needsWhy: "The Safety tab draws the fires-near-this-climb card, which the route page mounts for it (RouteDetail.jsx hands it to this tab alone)." },
  { id: "s_r_find", col: "screen", group: "Screens", agent: "screens", label: "Route: Find", about: "Open crews and climbers for this climb, and Start a crew here.",
    routeTabs: ["partners"], roots: [c("RoutePartnersTab"), c("PlaceFind")], viaApp: ["c_partners", "c_crews"] },
  { id: "s_r_photos", col: "screen", group: "Screens", agent: "screens", label: "Route: Photos", about: "Photos and topos of the climb, and adding one.",
    routeTabs: ["photos"], roots: [c("RoutePhotosTab"), c("TopoSection"), c("TopoPhotoModal")], viaApp: ["c_photos", "c_moderation"] },
  { id: "s_crews", col: "screen", group: "Screens", agent: "screens", label: "Crews: Mine", about: "Your crews, their days and Ready state, requests, friends, safety answers and trip recaps.",
    tabs: ["crew"], roots: [c("CrewListView"), c("CrewsViewSwitch"), c("CrewRequestsView"), c("CrewFriendsView"), c("CreateCrewSheet"), l("StartCrewSheet"), c("CrewInviteModal"), c("CrewSafetyScreen"), c("CrewReadyMoment"), c("TripRecapSheet"), c("TripReplySheet"), c("GroupCrewPicker"), l("CrewCard"), l("FloatPlans")], viaApp: ["c_crews", "c_partners", "c_social", "c_live"] },
  { id: "s_chat", col: "screen", group: "Screens", agent: "screens", label: "Chats", about: "Crew chats and direct messages, with photos and videos.",
    roots: [c("CrewChatScreen"), c("DirectChatScreen"), l("Inbox")], viaApp: ["c_messaging", "c_live", "c_moderation"] },
  { id: "s_find", col: "screen", group: "Screens", agent: "screens", label: "Crews: Find", about: "Search a place for open crews and climbers, a climber's profile sheet, and connecting.",
    tabs: ["discover"], roots: [c("DiscoverTab"), l("PartnerSearch"), l("CrewFinder"), c("ConnectModal"), c("ClimberProfileSheet"), l("MyPartnerAreas"), c("PartnerRequirementsPanel")], viaApp: ["c_partners", "c_crews", "c_social", "c_profile"] },
  { id: "s_groups", col: "screen", group: "Screens", agent: "screens", label: "Groups", about: "Your groups, their posts, events and members, and discovering groups.",
    tabs: ["groups"], roots: [c("GroupsTab"), c("GroupFormSheet"), c("GroupMemberActionSheet"), c("GroupReportSheet"), c("GroupAboutTab"), c("GroupDiscussionTab"), c("GroupEventsTab"), c("GroupMembersTab"), c("GroupEventForm"), c("GroupEventPlace"), c("GroupPlaceFields"), c("GroupPhotoFields"), c("GroupCustomizeFields"), c("GroupJoinQuestionsEditor")], viaApp: ["c_groups", "c_comments"] },
  { id: "s_logbook", col: "screen", group: "Screens", agent: "screens", label: "Logbook", about: "Objectives, completed climbs, lists, logging a climb, trip reports, importing logs, your year.",
    tabs: ["logbook"], roots: [c("LogbookTab"), c("ObjectivesList"), c("LogClimbSheet"), c("PostClimbSheet"), c("LogImportSheet"), c("LogRoutePicker"), l("TripReport"), c("SharedListView"), c("YearInClimbing"), l("Calendar"), l("ListsManager")], viaApp: ["c_logs", "c_lists", "c_crews", "c_photos", "c_catalog"] },
  { id: "s_ranks", col: "screen", group: "Screens", agent: "screens", label: "Ranks", about: "The leaderboards and the top contributors.",
    tabs: ["ranks"], roots: [l("Leaderboards"), c("TopContributors")], viaApp: ["c_logs"] },
  { id: "s_profile", col: "screen", group: "Screens", agent: "screens", label: "Profile", about: "Your profile, résumé, verification, vouches, friends and blocked climbers.",
    tabs: ["me"], roots: [c("MeTab"), l("EditProfileScreen"), c("Resume"), c("GiveVouchSheet"), c("FriendsSheet"), c("BlockedClimbersSheet"), l("VerifyEmailPanel")], viaApp: ["c_profile", "c_social", "c_photos", "c_partners"] },
  { id: "s_settings", col: "screen", group: "Screens", agent: "screens", label: "Settings", about: "Units and dates, privacy, notification switches, your data, deleting your account.",
    roots: [c("SettingsMenuSheet"), c("SettingsPrivacySheet"), c("SettingsNotifsSheet"), c("SettingsDataSheet"), c("SettingsLegalSheet"), c("PrivacySheet"), c("DataRequestSheet"), c("DeleteAccountConfirm")], viaApp: ["c_profile", "c_admin", "c_partners", "c_logs"] },
  { id: "s_menu", col: "screen", group: "Screens", agent: "screens", label: "Menu and help", about: "The Menu, How ClimbMatch works, About, the legal pages, feedback and the first-run walk.",
    roots: [c("MenuSignposts"), l("Help"), c("AboutSheet"), l("LegalView"), l("AppFeedback"), c("PolicyUpdateNotice"), c("OnboardingSheet"), l("Onboarding")], viaApp: ["c_moderation"] },
  { id: "s_signin", col: "screen", group: "Screens", agent: "screens", label: "Sign in", about: "The login screen, sign up, password reset and the first paint.",
    roots: [c("LoginScreen"), l("AuthModal"), l("BootSplash")], viaApp: ["c_auth"] },
  { id: "s_contribute", col: "screen", group: "Screens", agent: "screens", label: "Add or fix info", about: "Suggesting an edit to a climb or area, adding a climb or area, sun corrections, GPS tracks.",
    roots: [l("AddRoute"), l("AddArea"), l("AreaSuggestFix"), c("SuggestFix"), c("Contributions"), c("SunCorrect"), l("FlagRouteInfo"), l("AreaWrongSpot"), l("RouteWrongSpotButton")], viaApp: ["c_contributions", "c_admin", "c_moderation"] },
  { id: "s_report", col: "screen", group: "Screens", agent: "screens", label: "Reports and safety", about: "Reporting a climber, a photo or a post, area warnings, and safety notices.",
    roots: [l("ReportContentSheet"), c("ReportUserSheet"), c("ReportModal"), l("AreaWarningSheet"), l("SafetyNotices"), l("FireAlertSheet")], viaApp: ["c_moderation", "c_contributions"] },
  { id: "s_desk", col: "screen", group: "Screens", agent: "screens", label: "Review desk", about: "This page: everything waiting for review, and this map.",
    screenKeys: ["desk"], roots: ["review/main.jsx"] },
  { id: "s_site", col: "screen", group: "Screens", agent: "release", label: "Website area pages", about: "The ready-made area pages and the sitemap a search engine reads, built with every update.",
    scripts: ["scripts/build-area-pages.mjs"], needs: ["t_catalog"], needsWhy: "The pages are written from the catalog at build time (scripts/build-area-pages.mjs)." },

  // ── app code: what reads and saves ──────────────────────────────────────────────────────────────
  { id: "c_catalog", col: "code", group: "App code", agent: "screens", label: "Catalog and search", about: "Reads climbs, areas and places, and runs the searches.", files: ["lib/db-catalog.js", "lib/db-catalog-more.js", "lib/db-route-row.js", "lib/db-search.js"] },
  { id: "c_crews", col: "code", group: "App code", agent: "screens", label: "Crews and objectives", about: "Crews, their days, rides and safety answers, objectives and saved areas.", files: ["lib/db-crews.js"] },
  { id: "c_partners", col: "code", group: "App code", agent: "screens", label: "Partners", about: "Partner search, listings, invites and requests.", files: ["lib/db-partners.js"] },
  { id: "c_groups", col: "code", group: "App code", agent: "screens", label: "Groups", about: "Groups, posts, events and membership.", files: ["lib/db-groups.js"], needs: ["j_screen"], needsWhy: "The database sends each new post to content screening." },
  { id: "c_messaging", col: "code", group: "App code", agent: "screens", label: "Messages", about: "Crew chat and direct messages.", files: ["lib/db-messaging.js"], needs: ["j_screen"], needsWhy: "The database sends each new message to content screening." },
  { id: "c_logs", col: "code", group: "App code", agent: "screens", label: "Logs and ratings", about: "Logged climbs, trip reports, kudos, star and difficulty ratings, hazard votes.", files: ["lib/db-logs.js"] },
  { id: "c_contributions", col: "code", group: "App code", agent: "screens", label: "Edits and reports", about: "Suggested edits, flags, link-ups and reports sent for review.", files: ["lib/db-contributions.js"] },
  { id: "c_moderation", col: "code", group: "App code", agent: "screens", label: "Review and standing", about: "The review queues, notices, appeals, photo moderation and field locks.", files: ["lib/db-moderation.js"] },
  { id: "c_photos", col: "code", group: "App code", agent: "screens", label: "Photos and topos", about: "Uploading, listing and liking photos and topos.", files: ["lib/db-photos.js", "lib/db-photo-files.js", "lib/photoUpload.js"] },
  { id: "c_profile", col: "code", group: "App code", agent: "screens", label: "Profiles", about: "Your profile, résumé, zip, tracked lists and notification state.", files: ["lib/db-profile.js"] },
  { id: "c_social", col: "code", group: "App code", agent: "screens", label: "Friends and vouches", about: "Connections, vouches, blocks, restrictions and base check-ins.", files: ["lib/db-social.js"] },
  { id: "c_lists", col: "code", group: "App code", agent: "screens", label: "Lists and trip plans", about: "Your lists and saved itineraries.", files: ["lib/db-lists.js"] },
  { id: "c_comments", col: "code", group: "App code", agent: "screens", label: "Comments", about: "Comments, likes and reactions.", files: ["lib/db-comments.js"], needs: ["j_screen"], needsWhy: "The database sends each new comment to content screening." },
  { id: "c_admin", col: "code", group: "App code", agent: "screens", label: "Desk and requests", about: "The Review desk's reads, feedback, data requests, adding an area, deleting an account.", files: ["lib/db-admin.js"] },
  { id: "c_auth", col: "code", group: "App code", agent: "screens", label: "Sign-in", about: "Signing in and out, sessions and the captcha.", files: ["lib/auth.js", "src/AuthContext.tsx", "lib/sessionUid.js", "lib/captcha.jsx"] },
  { id: "c_push", col: "code", group: "App code", agent: "screens", label: "Phone notifications", about: "Registers this device for notifications while the app is closed.", files: ["lib/push.js"], needs: ["j_push"], needsWhy: "A registered device is only told anything when the push sender runs." },
  { id: "c_live", col: "code", group: "App code", agent: "screens", label: "Live updates", about: "New messages, typing, who is on a climb's page and moderation changes, as they happen.", files: ["lib/live.js", "lib/presence.js", "lib/useChatLoading.js"], needs: ["x_live"], needsWhy: "Reading chats (lib/useChatLoading.js) opens the chat and inbox channels itself; App (ClimbMatch.jsx) opens the typing ones." },
  { id: "c_offline", col: "code", group: "App code", agent: "screens", label: "Offline maps and catalog", about: "Downloaded areas, map tiles kept on the phone, and the catalog remembered between visits.", files: ["lib/offlineStore.js", "lib/offlineTiles.js", "lib/query-persist.js", "public/sw.js"] },
  { id: "c_forecast", col: "code", group: "App code", agent: "screens", label: "Forecasts and snow", about: "Weather, air quality, stream flow, snow stations and avalanche bulletins.", files: ["lib/forecast.js", "lib/snotel.js", "lib/avalanche.js"] },
  { id: "c_maps", col: "code", group: "App code", agent: "screens", label: "Maps", about: "Every map: tiles, terrain shading, the 3D view, trail routing and elevation.", files: ["lib/mapKit.jsx", "lib/trailRouting.js", "lib/terrainShade.js", "lib/Route3DView.jsx", "lib/DrawRoute.jsx"] },
  { id: "c_fire", col: "code", group: "App code", agent: "screens", label: "Fire and smoke", about: "Fires near a climb and the fire map.", files: ["lib/FireMap.jsx", "lib/FireNearRoute.jsx", "lib/fire.js"] },
  { id: "c_places", col: "code", group: "App code", agent: "screens", label: "Place lookups", about: "Your home town from the device, and the county for rescue contacts.", files: ["lib/homeFromDevice.js", "lib/rescueCounty.js"] },
  { id: "c_gps", col: "code", group: "App code", agent: "screens", label: "GPS track submission", about: "Sending a recorded track for review.", files: ["lib/GpsSubmissionModal.jsx"] },
  { id: "c_export", col: "code", group: "App code", agent: "screens", label: "Your data export", about: "Builds the copy of your data that Settings offers.", files: ["lib/dataExport.js"] },
  { id: "c_errors", col: "code", group: "App code", agent: "screens", label: "Crash reporting", about: "Sends crashes, and reads and saves that failed, to the team.", files: ["lib/errorReport.js"] },
  { id: "c_ads", col: "code", group: "App code", agent: "screens", label: "Ads", about: "The ad slots.", files: ["lib/Ads.jsx"] },

  // ── jobs: what runs on its own ──────────────────────────────────────────────────────────────────
  { id: "j_push", col: "code", group: "Jobs", agent: "jobs", label: "Push sender", about: "Sends phone notifications, on three database schedules: comments, fires near you, and clearing the queue.",
    functions: ["send-push"], crons: ["push-comment-flush", "push-fire-scan", "push-outbox-purge"], needs: ["x_pushsvc"], needsWhy: "Each phone is reached through its maker's push service." },
  { id: "j_gps", col: "code", group: "Jobs", agent: "jobs", label: "GPS track checker", about: "Checks each submitted track and emails the owner and the climber about it.", functions: ["validate-gps", "notify-gps-admin", "notify-gps-climber"] },
  { id: "j_screen", col: "code", group: "Jobs", agent: "jobs", label: "Content screening", about: "Screens each new post, message and comment, and holds what looks wrong for a person.", functions: ["screen-content"], needs: ["x_ai"], needsWhy: "The text check is an AI model and the image check an outside service; the term list runs without either." },
  { id: "j_mail", col: "code", group: "Jobs", agent: "jobs", label: "Report emails", about: "Emails the owner about a safety report or an accessibility report.", functions: ["notify-safety-report", "notify-accessibility-report"] },
  { id: "j_delete", col: "code", group: "Jobs", agent: "jobs", label: "Account deletion", about: "Removes an account and its data on request.", functions: ["delete-account"] },
  { id: "j_maplink", col: "code", group: "Jobs", agent: "jobs", label: "Map link reader", about: "Turns a pasted map link into a place.", functions: ["resolve-map-link"], needs: ["o_maplinks"], needsWhy: "It follows the short link to the map service that issued it." },
  { id: "j_autopilot", col: "code", group: "Jobs", agent: "jobs", label: "Review autopilot", about: "Researches held edits every hour and decides what two sources settle.",
    launchd: "com.climbmatch.review-autopilot", everyMin: 60, scripts: ["scripts/review-autopilot.mjs"], needs: ["t_edits", "t_safety", "x_ai"], needsWhy: "It runs on the owner's Mac with the service key (scripts/review-autopilot.mjs)." },
  { id: "j_notes", col: "code", group: "Jobs", agent: "jobs", label: "Note runner", about: "Turns each item of the owner's to-do note into its own working session.", launchd: "com.climbmatch.note-sessions" },
  { id: "j_team", col: "code", group: "Jobs", agent: "jobs", label: "Agent team manager", about: "Checks this map every 5 minutes and hands each problem to a specialist.",
    launchd: "com.climbmatch.system-watch", everyMin: 5, scripts: ["scripts/system-watch.mjs", "scripts/system-incident.mjs", "scripts/system-watch-cron.sh"], needs: ["t_system"], needsWhy: "It writes what it finds to the app health tables." },

  // ── from code to the live site ──────────────────────────────────────────────────────────────────
  { id: "r_frame", col: "ship", group: "From code to live", agent: "screens", label: "App frame", about: "The boot, navigation and shared state every screen runs inside.", files: FRAME_FILES.concat(["lib/supabase.js", "lib/db.js", "lib/db-shared.js", "lib/save.js", "lib/queryClientRef.js"]) },
  { id: "r_checks", col: "ship", group: "From code to live", agent: "release", label: "Checks on main", about: "The build, the guards and the scheduled walks of the live site.",
    workflows: ["build-check.yml", "render-guards.yml", "zero-state.yml", "silent-reverts.yml", "area-count-drift.yml", "rappel-length-drift.yml", "state-snapshots.yml", "trailhead-direction-shape.yml", "ops-status.yml", "live-site-check.yml", "deploy-drift.yml", "team-drill.yml", "private-data.yml"] },
  { id: "r_deploy", col: "ship", group: "From code to live", agent: "release", label: "Deploy", about: "Builds the latest code and publishes it.", workflows: ["deploy.yml"] },
  { id: "r_live", col: "ship", group: "From code to live", agent: "release", label: "Live site", about: "What climbers are served, and whether it is the latest code." },
  { id: "r_db", col: "ship", group: "From code to live", agent: "database", label: "Database updates", about: "Structure changes, applied to the live database when a change is merged." },
  { id: "r_ios", col: "ship", group: "From code to live", agent: "release", label: "iPhone app build", about: "The app wrapped for the App Store. Built by hand, not on every update." },

  // ── database ────────────────────────────────────────────────────────────────────────────────────
  { id: "t_catalog", col: "store", group: "Database", agent: "database", label: "Climbs and areas", about: "The catalog: every climb, area and place.", guest: ["routes", "areas"],
    tables: ["routes", "areas", "places", "area_route_rollup", "area_subtree_rollup", "route_link_ups", "route_pairs", "route_views"] },
  { id: "t_crews", col: "store", group: "Database", agent: "database", label: "Crews", about: "Crews, members, days, rides, safety answers and trip recaps.",
    tables: ["crews", "crew_members", "crew_day_acks", "crew_departures", "crew_email_invites", "crew_float_filings", "crew_past_state", "crew_removal_votes", "crew_rides", "crew_safety_answers", "crew_trip_replies", "crew_trip_reports"] },
  { id: "t_objectives", col: "store", group: "Database", agent: "database", label: "Objectives and saved places", about: "Objectives, target days, saved areas and tracked lists.",
    tables: ["objectives", "objective_target_days", "saved_areas", "profile_tracked_lists"] },
  { id: "t_partners", col: "store", group: "Database", agent: "database", label: "Partner listings", about: "Where climbers are listed as looking for partners, and the zip lookup behind distance.",
    tables: ["partner_areas", "route_partner_listings", "profile_zips", "zip_centroids"] },
  { id: "t_groups", col: "store", group: "Database", agent: "database", label: "Groups", about: "Groups, members, posts, events and RSVPs.",
    tables: ["groups", "group_members", "group_member_prefs", "group_posts", "group_post_reactions", "group_post_saves", "group_events", "group_event_invites", "group_event_rsvps", "group_join_answers", "group_join_declines", "group_bans", "group_reports"] },
  { id: "t_messages", col: "store", group: "Database", agent: "database", label: "Messages", about: "Direct messages, crew chat and what has been read.",
    tables: ["messages", "crews_messages", "conversation_state", "crew_reads"] },
  { id: "t_logs", col: "store", group: "Database", agent: "database", label: "Climb logs and ratings", about: "Logged climbs and trip reports, kudos, ratings and hazard votes.",
    tables: ["climb_logs", "climb_log_confirmations", "climb_log_partner_names", "kudos", "route_ratings", "route_difficulty_ratings", "hazard_votes"] },
  { id: "t_edits", col: "store", group: "Database", agent: "database", label: "Edits and review", about: "Suggested edits, flags, locks, the research ledger and the AI's verdicts.",
    tables: ["contributions", "contribution_fields", "contribution_sends", "contribution_standing", "route_flags", "route_field_confidence", "route_field_evidence", "review_ai_verdicts", "review_worklist", "review_bot_accounts", "route_base_checkins", "route_base_pin_changes", "data_team_activity"] },
  { id: "t_gps", col: "store", group: "Database", agent: "database", label: "GPS tracks", about: "Submitted tracks and the emails sent about them.", tables: ["gps_submissions", "gps_notifications"] },
  { id: "t_safety", col: "store", group: "Database", agent: "database", label: "Safety and moderation", about: "Reports, decisions, appeals, standing, notices, blocks and the screening terms.",
    tables: ["user_reports", "content_reports", "moderation_actions", "moderation_appeals", "account_standing", "user_notices", "safety_ai_suggestions", "screening_terms", "blocked_users", "restricted_users"] },
  { id: "t_photos", col: "store", group: "Database", agent: "database", label: "Photos and topos", about: "Photo and topo records, drawn lines and likes.", tables: ["topos", "topo_lines", "photo_likes"] },
  { id: "t_profiles", col: "store", group: "Database", agent: "database", label: "Profiles", about: "Profiles, résumés, condition preferences, emergency contacts and verification.",
    tables: ["profiles", "climber_resumes", "profile_condition_prefs", "profile_emergency_contacts", "verification_records"] },
  { id: "t_social", col: "store", group: "Database", agent: "database", label: "Friends and vouches", about: "Connections and vouches.", tables: ["connections", "connection_events", "vouches", "vouch_marks"] },
  { id: "t_lists", col: "store", group: "Database", agent: "database", label: "Lists and trip plans", about: "Your lists and saved itineraries.", tables: ["user_lists", "user_itineraries"] },
  { id: "t_comments", col: "store", group: "Database", agent: "database", label: "Comments", about: "Comments, likes and reactions.", tables: ["comments", "comment_likes", "comment_reactions"] },
  { id: "t_notifs", col: "store", group: "Database", agent: "database", label: "Notifications and push", about: "What you have seen, registered phones and the push queue.",
    tables: ["notification_state", "push_subscriptions", "push_outbox", "push_comment_pending", "push_fire_sent"] },
  { id: "t_requests", col: "store", group: "Database", agent: "database", label: "Feedback and requests", about: "App feedback, accessibility reports and data requests.", tables: ["app_feedback", "accessibility_reports", "data_requests"] },
  { id: "t_system", col: "store", group: "Database", agent: "database", label: "App health and settings", about: "Crash reports, this map's checks and incidents, settings, secrets and rate limits.",
    tables: ["app_errors", "system_checks", "system_incidents", "system_team", "app_settings", "app_secrets", "edge_rate_events"] },

  // ── storage, sign-in, live ──────────────────────────────────────────────────────────────────────
  { id: "x_storage", col: "store", group: "Storage and sign-in", agent: "database", label: "Photo and video files", about: "The files behind every photo, topo and chat video.", buckets: ["topo-photos", "chat-videos"] },
  { id: "x_auth", col: "store", group: "Storage and sign-in", agent: "database", label: "Sign-in accounts", about: "The sign-in service: accounts, sessions and password resets.", auth: true },
  { id: "x_live", col: "store", group: "Storage and sign-in", agent: "database", label: "Live channels", about: "The live connection that carries new messages and typing.", realtime: true },

  // ── outside services ────────────────────────────────────────────────────────────────────────────
  { id: "o_weather", col: "store", group: "Outside services", agent: "services", label: "Weather providers", about: "Forecasts, past weather, air quality and stream flow, from several weather services.",
    hosts: ["api.open-meteo.com", "ensemble-api.open-meteo.com", "archive-api.open-meteo.com", "air-quality-api.open-meteo.com", "api.weather.gov", "api.met.no", "geo.weather.gc.ca", "mesonet.agron.iastate.edu", "waterservices.usgs.gov"],
    probes: [["Open-Meteo", "https://api.open-meteo.com/v1/forecast?latitude=47.6&longitude=-121.9&current=temperature_2m"], ["US weather service", "https://api.weather.gov/"], ["Norway weather service", "https://api.met.no/weatherapi/locationforecast/2.0/status"]] },
  { id: "o_snow", col: "store", group: "Outside services", agent: "services", label: "Avalanche and snow", about: "Avalanche bulletins and snow station readings.", hosts: ["api.avalanche.org", "wcc.sc.egov.usda.gov"],
    probes: [["Avalanche bulletins", "https://api.avalanche.org/v2/public/products/map-layer"]] },
  { id: "o_fire", col: "store", group: "Outside services", agent: "services", label: "Fire and smoke data", about: "Active fires and smoke, for the fire map and fire alerts.", hosts: ["cwfis.cfs.nrcan.gc.ca", "mapservices.weather.noaa.gov", "services3.arcgis.com", "services9.arcgis.com"],
    probes: [["US fire perimeters", "https://services3.arcgis.com/"]] },
  { id: "o_tiles", col: "store", group: "Outside services", agent: "services", label: "Map tiles and terrain", about: "The map pictures, satellite layers, terrain heights and the map library itself.",
    hosts: ["tile.openstreetmap.org", "tile.opentopomap.org", "a.tile.opentopomap.org", "opentopomap.org", "server.arcgisonline.com", "basemap.nationalmap.gov", "gibs.earthdata.nasa.gov", "cmr.earthdata.nasa.gov", "s3.amazonaws.com", "cdnjs.cloudflare.com"],
    probes: [["OpenStreetMap", "https://tile.openstreetmap.org/5/5/11.png"], ["OpenTopoMap", "https://a.tile.opentopomap.org/5/5/11.png"], ["Esri imagery", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/5/11/5"], ["USGS topo", "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/5/11/5"]] },
  { id: "o_lookup", col: "store", group: "Outside services", agent: "services", label: "Place and trail lookups", about: "Place names, elevation at a point, trail routing and county lookup.", hosts: ["nominatim.openstreetmap.org", "elevation.nationalmap.gov", "brouter.de", "geo.fcc.gov"],
    probes: [["Trail routing", "https://brouter.de/brouter-web/"], ["County lookup", "https://geo.fcc.gov/api/census/"]] },
  { id: "o_captcha", col: "store", group: "Outside services", agent: "services", label: "Captcha", about: "The check that a sign-up is a person.", hosts: ["challenges.cloudflare.com"], probes: [["Captcha", "https://challenges.cloudflare.com/turnstile/v0/api.js"]] },
  { id: "o_ads", col: "store", group: "Outside services", agent: "services", label: "Ad network", about: "Where the ad slots are filled from.", hosts: ["pagead2.googlesyndication.com"] },
  { id: "o_email", col: "store", group: "Outside services", agent: "services", label: "Email sender", about: "Sends the owner's and climbers' emails.", hosts: ["api.resend.com"] },
  { id: "o_maplinks", col: "store", group: "Outside services", agent: "services", label: "Map link services", about: "Google's and Apple's short map links, followed to find the place." },
  { id: "x_ai", col: "store", group: "Outside services", agent: "services", label: "AI services", about: "The AI model that screens text and researches edits, and the image check." },
  { id: "x_pushsvc", col: "store", group: "Outside services", agent: "services", label: "Phone push services", about: "Apple's, Google's and Mozilla's services that deliver a notification to a phone." },
  { id: "o_github", col: "store", group: "Outside services", agent: "release", label: "GitHub", about: "Holds the code, runs the checks and hosts the live site.", hosts: ["api.github.com"], probes: [["GitHub", "https://api.github.com/"]] },
];

/** Hosts the app only LINKS to (a button that opens another site, a guide, a share target) or names without
 *  fetching (an XML namespace, a credit line). A host found in app code must be here or in a part's `hosts`. */
export const LINK_ONLY_HOSTS = [
  "apps.apple.com", "play.google.com", "avalanche.org", "avtraining.org", "avysavvy.avalanche.ca", "barbs2989.github.io", "blackdiamondequipment.com",
  "blog.alpineclubofcanada.ca", "caltopo.com", "claude.ai", "climbmatch.app", "example.invalid", "fire.airnow.gov", "forecast.weather.gov", "foxmountainguides.com",
  "github.com", "images.unsplash.com", "inciweb.wildfire.gov", "joe-stock-4y5n.squarespace.com", "maps.apple.com", "ns.adobe.com", "ortovox.com",
  "publications.americanalpineclub.org", "registry.opendata.aws", "services.thebmc.co.uk", "twitter.com", "user.xmission.com", "vdiffclimbing.com", "weather.gc.ca",
  "www.alpineascents.com", "www.alpineinstitute.com", "www.alpinesavvy.com", "www.animatedknots.com", "www.chrisensoll.com", "www.esri.com", "www.facebook.com",
  "www.fs.usda.gov", "www.gaiagps.com", "www.google.com", "www.mountain-forecast.com", "www.mountaineers.org", "www.needlesports.com", "www.nps.gov",
  "www.openstreetmap.org", "www.petzl.com", "www.recreation.gov", "www.rmiguides.com", "www.theuiaa.org", "www.topografix.com", "www.vdiffclimbing.com", "www.w3.org",
  "www.weather.gov", "deno.land", "esm.sh", "americanalpineclub.org", "avalanche.ca", "nwac.us", "people.bath.ac.uk", "thebmc.co.uk", "www.amga.com",
  "www.cdc.gov", "www.climbing.com", "www.nols.edu", "www.ortovox.com", "www.thebmc.co.uk",
];
