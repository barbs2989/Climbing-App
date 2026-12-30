import { fileURLToPath } from "node:url";
// Every static guard has to answer one question before it prints "ok": did it actually
// read the app? None of them asked it, and this codebase has already been bitten by the
// answer being no.
//
// #547 is the case on record. The three-way split (#497/#508) moved most of the app out
// of ClimbMatch.jsx into ClimbMatchCore.jsx and RouteDetail.jsx, while check:refs and
// check:hooks still named only the entry files — so for a week the guard that exists to
// stop production blank screens was reading 24% of the app and reporting green on the
// other 76%.
//
// The fix for #547 added the missing names and then filtered the list with existsSync:
//
//     const FILES = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", ...]
//       .filter(f => fs.existsSync(path.join(ROOT, f)));
//
// which preserves the exact failure it documents. A renamed or moved file does not fail
// the guard; it silently drops out of the list and the guard reports green on whatever
// is left. That is the same shape as the retired check:dead-flag-gates printing ok having loaded no
// files, and check:overlay-scroll's anchor-lost case exiting 0 having verified nothing:
// a guard you believe you have and do not.
//
// So: a missing required source is a HARD FAILURE here, never a quietly shorter list.
import fs from "node:fs";
import path from "node:path";

// The app source files that any whole-app guard must be reading. Deliberately not
// "every file" — these are the three that hold the app, so their absence from a scan
// means the scan covered a fraction of it. main.jsx is the entry shim and the component
// folders are enumerated dynamically, so neither belongs in a must-exist list.
export const REQUIRED = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx"];

const bail = (guard, msg) => {
  console.error(`\n${guard} FAILED — ${msg}`);
  console.error("This is a coverage failure, not a code failure: the guard cannot report");
  console.error("green about source it never read. Update the guard to match the new layout.\n");
  process.exit(1);
};

// ── Where components live ───────────────────────────────────────────────────────────────────
// lib/ holds the DB, auth and area-browser modules plus the screens moved out of core in 2026-09;
// src/components/ holds the single-job TypeScript components being extracted from the three app
// files since 2026-10 (docs/refactor-progress.md). A guard that enumerates "the component files"
// must see BOTH, or a component in the new folder is invisible to it — the #547 shape again, one
// directory over. So the list is built here, once, and every guard takes it from here.
//
//   componentFiles(root)             → every .jsx/.tsx under lib/ (flat) and src/components/ (recursive),
//                                      plus each hook moved out of App (lib/use<Thing>.js in MOVED)
//   componentFiles(root, { js: true }) → ...plus the .js/.ts modules beside them (db.js, auth.js, ...)
//
// Root-relative, sorted, so two guards agree on the order. lib/ missing or empty is a hard failure
// (it cannot be right); src/components/ may be absent until the first component lands, and the
// files KNOWN to have moved there are each asserted by name in readParentSource().
export const COMPONENT_DIRS = ["lib", "src/components"];
export function componentFiles(root, { js = false, guard = "a guard" } = {}) {
  const ext = js ? /\.[jt]sx?$/ : /\.[jt]sx$/;
  const libDir = path.join(root, "lib");
  if (!fs.existsSync(libDir)) {
    bail(guard, "there is no lib/ directory, so the DB, auth and area-browser modules went unscanned");
  }
  const out = fs.readdirSync(libDir).filter((f) => ext.test(f)).map((f) => "lib/" + f);
  if (!out.length) bail(guard, "lib/ contains no .js/.jsx files, which cannot be right");
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (ext.test(e.name) && !/\.d\.ts$/.test(e.name)) out.push(path.relative(root, p).replace(/\\/g, "/"));
    }
  };
  const comp = path.join(root, "src/components");
  if (fs.existsSync(comp)) walk(comp);
  // A HOOK moved out of App (lib/use<Thing>.js, registered in MOVED) is App's own code: it shows toasts and makes
  // writes. It is a .js file, which the default list leaves out, so a guard that walks "the component files" beside
  // a raw read of ClimbMatch.jsx would stop seeing it (check:preview-claims counted 11 fewer toasts, 2026-12-26).
  for (const f of MOVED_ALL) if (/^lib\/use\w+\.js$/.test(f) && !out.includes(f) && fs.existsSync(path.join(root, f))) out.push(f);
  return out.sort();
}

// For guards that name their inputs (check:refs, check:hooks). Returns the app source
// list — the required files, main.jsx if present, and every component file — and exits
// naming any required file it could not find, rather than dropping it.
export function appSources(root, guard) {
  const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(root, f)));
  if (missing.length) {
    bail(guard, `${missing.length} required app source(s) are missing: ${missing.join(", ")}`);
  }
  const list = [...REQUIRED];
  if (fs.existsSync(path.join(root, "main.jsx"))) list.push("main.jsx");
  return list.concat(componentFiles(root, { js: true, guard }));
}

// For guards that discover their inputs by walking the tree. Walking is already the
// safer design — it picks up a new file the day it lands — but it fails open in the
// other direction: a SKIP list that grows, a renamed root, or an extension filter that
// stops matching yields [] and every "no findings" check then passes vacuously.
//
// Accepts absolute or root-relative paths.
export function assertCovered(files, root, guard, required = REQUIRED) {
  if (!files || !files.length) {
    bail(guard, "the source walk found no files at all, so every assertion below passed on an empty set");
  }
  const seen = new Set(files.map((f) => (path.isAbsolute(f) ? path.relative(root, f).replace(/\\/g, "/") : f)));
  const missing = required.filter((f) => !seen.has(f));
  if (missing.length) {
    bail(guard, `the source walk covered ${files.length} file(s) but not ${missing.join(", ")}`);
  }
  return files;
}

// ── Components moved OUT of an app file ─────────────────────────────────────────────────────
// Splitting the startup bundle (2026-09) moved whole components, verbatim, into lib/<Name>.jsx;
// the extraction into single-job components (2026-10) moves them into src/components/<Name>.tsx.
// Either way, the component is still the parent file's code as far as the guards are concerned.
// Most guards were written while the code was in the parent and read the parent by text — so
// after a move they do not fail, they go BLIND: every pattern that used to match inside the
// component matches nothing, and a rule that only ever forbids passes.
//
// readParentSource(root, parent) rebuilds the text the parent had before the moves: the parent,
// then each moved file with its import lines dropped and `export default function` turned back
// into `function`. That is a valid module (the moved imports were the parent's own bindings or
// the parent's own imports), so text scans, regexes and Babel parses all see the moved code as
// they did before — the parses must carry the "typescript" plugin, which every guard's does. A
// guard that reads a parent by text should read it through here (readAppFile does it for a file
// loop); one that BUNDLES core to execute it must import the moved component instead, since a
// bundle cannot be rebuilt this way — coreModuleEntry() below.
//
// Every extracted component is REGISTERED here under its parent, in the same PR as the move
// (docs/refactor-progress.md). A moved file that is missing is a HARD failure, for the reason at
// the top of this file. Each moved file must have exactly one `export default function` — the
// convention the stitch depends on, and the one the progress doc states.
export const MOVED = {
  "ClimbMatchCore.jsx": [
    "lib/PartnerSearch.jsx", "lib/Leaderboards.jsx", "lib/CrewFinder.jsx",
    "lib/CrewCard.jsx", "lib/AddRoute.jsx", "lib/LogAscent.jsx",
    "lib/ListsManager.jsx", "lib/TripReport.jsx", "lib/EditProfileScreen.jsx",
    "lib/Help.jsx", "lib/LegalView.jsx", "lib/Calendar.jsx", "lib/FriendsList.jsx", "lib/Inbox.jsx",
    "lib/GiveVouch.jsx", "lib/Onboarding.jsx", "lib/ShareCard.jsx", "lib/NotifPanel.jsx",
    "lib/MyAscents.jsx", "lib/SafetyTab.jsx",
    // Not moved OUT of core — born lazy (0300/0302) — but registered the same way so every guard that
    // reads "core" (overlay discovery, absence copy, real-profile rows, popup chrome) sees them.
    "lib/MyPartnerAreas.jsx", "lib/StartCrewSheet.jsx",
    "src/components/ClimbTableRow.tsx",
    "src/components/RiskBadge.tsx",
    "src/components/FindViewSwitch.tsx",
    "src/components/DiscBadge.tsx",
    "src/components/DiscBadges.tsx",
    "src/components/Lbl.tsx",
    "src/components/CountUp.tsx",
    "src/components/Pill.tsx",
    "src/components/ActionIcon.tsx",
    "src/components/ElevChart.tsx",
    "src/components/DiscIcon.tsx",
    "src/components/Av.tsx",
    "src/components/GPXMap.tsx",
    "src/components/SwipeRow.tsx",
    "src/components/ChatComposer.tsx",
    "src/components/ScreenSkeleton.tsx",
    "src/components/OverlaySkeleton.tsx",
    "src/components/MessageRow.tsx",
    "src/components/TypingIndicator.tsx",
    "src/components/Hr.tsx",
    "src/components/Stars.tsx",
    "src/components/Bar.tsx",
    "src/components/CardHead.tsx",
    "src/components/PhotoAltField.tsx",
    "src/components/PhotoDescribeBox.tsx",
    "src/components/ShareExportRow.tsx",
    "src/components/ReactionPicker.tsx",
    "src/components/TopContribBadge.tsx",
    "src/components/PlaceMatches.tsx",
    "src/components/MiniCalendar.tsx",
    "src/components/SunCorrect.tsx",
    "src/components/AreaRegionSelect.tsx",
    "src/components/AreaNameSearch.tsx",
    "src/components/PickedPlaceChip.tsx",
    "src/components/AreaPlacePicker.tsx",
    "src/components/ClimbBrowseByArea.tsx",
    "src/components/ClimbNameSearch.tsx",
    "src/components/TopContributors.tsx",
    "src/components/PhotoStrip.tsx",
    "src/components/ReportStats.tsx",
    "src/components/ItineraryEditor.tsx",
    "src/components/RealClimberRow.tsx",
    // The rest of a Find card behind View more, and the stepper from one card to the next (2026-12-25).
    "src/components/FindCardMore.tsx",
    // A long list draws its first few rows and a Show all button (long-list audit, 2026-12-26).
    "src/components/FirstFew.tsx",
    // The searched discipline's skills on a climber's card in Find (2026-12-24).
    "src/components/DisciplineSkills.tsx",
    "src/components/SkillFilter.tsx",
    // The match braid (2026-12-16): drawn by RealClimberRow and FullProfile, and as a mark on the Find page.
    "src/components/MatchBraid.tsx",
    "src/components/CommentMenu.tsx",
    "src/components/DbAreaLevel.tsx",
    "src/components/DbCountryAreaHits.tsx",
    "src/components/BadgeGrid.tsx",
    "src/components/VouchCard.tsx",
    "src/components/SpeedCompat.tsx",
    "src/components/TrackedLists.tsx",
    "src/components/SpeedProfile.tsx",
    "src/components/TickList.tsx",
    "src/components/CrewInviteModal.tsx",
    "src/components/SearchSplit.tsx",
    "src/components/WaypointMapPicker.tsx",
    "src/components/SharedListView.tsx",
    "src/components/ConnectModal.tsx",
    "src/components/AspectSunPanel.tsx",
    "src/components/Questionnaire.tsx",
    "src/components/RichEditor.tsx",
    "src/components/AreaTree.tsx",
    "src/components/LogRoutePicker.tsx",
    "src/components/ReportModal.tsx",
    "src/components/FriendsFeed.tsx",
    "src/components/Contributions.tsx",
    "src/components/DbAreaPicker.tsx",
    "src/components/AscentPyramid.tsx",
    "src/components/SendsCairn.tsx",
    "src/components/DbClimbPicker.tsx",
    "src/components/LoginScreen.tsx",
    "src/components/FloatPlan.tsx",
    "src/components/Comments.tsx",
    "src/components/Challenges.tsx",
    // This year's challenge rows, out of Challenges.tsx (itself moved from core).
    "src/components/YearChallenges.tsx",
    "src/components/Resume.tsx",
    "src/components/FullProfile.tsx",
    "src/components/PolicyUpdateNotice.tsx",
    // Ranks › By area's card and picker, out of lib/Leaderboards.jsx (itself moved from core).
    "src/components/RankAreaPicker.tsx",
    // The Day step's per-day tally, out of lib/CrewCard.jsx (itself moved from core).
    "src/components/DayTally.tsx",
    // Messages' Coming up day tag, out of lib/Inbox.jsx (itself moved from core).
    "src/components/DayTag.tsx",
    // Not moved out of core either: born SHARED (2026-12-16, the empty-list drawings). Ranks, the logbook,
    // Find, the Climbs search, Messages and Crews all draw it, so it is registered ONCE, under core, beside
    // the other presentational pieces those parents import; a guard reading core through the stitch sees it.
    "src/components/EmptyDrawing.tsx",
    "src/components/GradeFeelLadder.tsx",
    // The ridge above the Ranks table (2026-12-16): new, but it is Leaderboards' drawing, so its guards read it.
    "src/components/RankRidge.tsx",
  ],
  "lib/AlpineConditionsCard.jsx": [
    "src/components/AirSection.tsx",
    "src/components/AlertsSection.tsx",
    "src/components/AvalancheSection.tsx",
    "src/components/BackupPeaks.tsx",
    "src/components/DayByDay.tsx",
    "src/components/DayHead.tsx",
    "src/components/ForecastBox.tsx",
    "src/components/HourByHour.tsx",
    "src/components/OutcomesSection.tsx",
    "src/components/RangeLine.tsx",
    "src/components/ReportFreshness.tsx",
    "src/components/SeasonSection.tsx",
    "src/components/SnowSection.tsx",
    "src/components/SnowfallSection.tsx",
    "src/components/StreamsSection.tsx",
    "src/components/SunShadeSection.tsx",
  ],
  "lib/DbAreaBrowser.jsx": [
    "src/components/RouteRow.tsx",
    "src/components/AddHereFooter.tsx",
    "src/components/AreaGettingThere.tsx",
    "src/components/ClassicsList.tsx",
    "src/components/NearbyPeaks.tsx",
    "src/components/DbSearchSplit.tsx",
    "src/components/DbSuggestedClimbs.tsx",
    "src/components/PartnersHereCard.tsx",
    "src/components/SummitBriefing.tsx",
    "src/components/ObjectivesPanel.tsx",
    "src/components/StatePicker.tsx",
    "src/components/DbAreaTree.tsx",
    "src/components/NearMePanel.tsx",
    "src/components/AreaPage.tsx",
    "src/components/RouteFinderPanel.tsx",
  ],
  "EnrichmentPanels.jsx": [
    "src/components/Head.tsx",
    "src/components/EmptyPanel.tsx",
    "src/components/PeakMetadataPanel.tsx",
    "src/components/SeasonalGuidancePanel.tsx",
    "src/components/CrowdsPanel.tsx",
    "src/components/PartnerRequirementsPanel.tsx",
  ],
  "ClimbMatch.jsx": [
    // A HOOK, not a component: App's offline-states state and handlers (2026-12-26, the first slice of App's own
    // state to move out). Same contract: one `export default function`, every import on one line.
    "lib/useOfflineStates.js",
    "lib/useRouteRatings.js", // the open climb's stars, difficulty breakdown and hazard votes (2026-12-26)
    "lib/useCommentThreads.js", // which comment threads are read, and what a climber can do to a comment (2026-12-26)
    "lib/useMyItineraries.js", // the trip plans a climber saved for themselves (2026-12-26)
    "lib/usePushPermission.js", // phone notifications on this device: the ask, on and off, the tapped notification (2026-12-26)
    "lib/useGroupFeeds.js", // every group's posts and events as the screens read them: the read half of groups (2026-12-26)
    "lib/useGroupDiscover.js", // finding a group to join: the filters, Near you, the list, Recommended for you (2026-12-26)
    "lib/useCrewUpdates.js", // what a crew shares: size, meeting spot, dates, float plan, itinerary, gear (2026-12-26)
    "lib/useGroupPageState.js", // what the open group's page remembers: drafts, the post being edited, the sort (2026-12-26)
    "lib/useGroupPostActions.js", // editing, pinning, reacting to, saving and deleting a post in a group (2026-12-26)
    "lib/groupFeedOrder.js", // which of a group's posts show, and in what order (2026-12-26)
    "lib/groupRoster.js", // who is in the open group: the one list the count and the rows read (2026-12-26)
    "lib/useGroupEventActions.js", // RSVP, invite, cancel, and a host's repeating series (2026-12-26)
    "src/components/GroupPage.tsx",
    "src/components/GroupEventPage.tsx",
    "src/components/GroupEventInvite.tsx",
    "src/components/GroupFriendPicker.tsx",
    "src/components/GroupInviteSheet.tsx",
    "src/components/GroupFormSheet.tsx",
    "src/components/AppMenu.tsx",
    "src/components/CrewInvitePrompt.tsx",
    "src/components/ListShareSheet.tsx",
    "src/components/SendToFriends.tsx",
    "src/components/SendButton.tsx",
    "src/components/MutualFriendsSheet.tsx",
    "lib/useGroupFormActions.js", // creating, saving, handing over and deleting a group (2026-12-26)
    "lib/groupDraft.js", // the group form's draft into the fields it is saved with, or what still has to be fixed (2026-12-26)
    "src/components/GroupJoinAskSheet.tsx",
    "src/components/GroupReportSheet.tsx",
    "src/components/GroupMemberActionSheet.tsx",
    "src/components/GroupPostCard.tsx",
    "src/components/GroupPostMenu.tsx",
    "src/components/GroupPostShareSheet.tsx",
    "src/components/GroupComments.tsx",
    "lib/useGroupMembership.js", // getting into a group and out of one, and the one button that does it (2026-12-26)
    "lib/useChatSending.js", // sending a message, photo or video, to a climber or a crew (2026-12-26)
    "lib/useCrewJoinRequest.js", // asking to join a crew, and taking it back (2026-12-26)
    "lib/alertsList.js", // the notifications list on Home and in the side panel, and its count (2026-12-26)
    "lib/nextClimb.js", // Your next climb: which plan Home shows, or why it shows none (2026-12-26)
    "lib/crewAsk.js", // what Home's Get started card knows about your crews (2026-12-26)
    "lib/partnerAsk.js", // ...and about your partners (2026-12-26)
    "lib/routeWithEdits.js", // the open climb with approved edits laid over it (2026-12-26)
    "lib/crewFromRow.js", // a stored crew into the crew the screens draw (2026-12-26)
    "lib/mergeStoredCrews.js", // a fresh read laid over the crews on screen (2026-12-26)
    "lib/useChatLoading.js", // chats read, paged, arriving live, and unread (2026-12-26)
    "lib/useStartCrew.js", // starting a crew: the card, the row, the invites, the day (2026-12-26)
    "lib/useCrewMembers.js", // who is in a crew: invites, requests, the vote to remove, handing over, leaving (2026-12-26)
    "lib/useCrewDays.js", // how a crew settles on a day: the six handlers behind the days on a crew card (2026-12-26)
    "lib/useFriends.js", // friends and friend requests: the lists, the read that fills them, send / take back / accept / decline (2026-12-26)
    "lib/usePolicyPrompt.js", // the notice asking an account to accept the current Terms and Privacy Policy (2026-12-26)
    "src/components/YearInClimbing.tsx",
    "src/components/CrewRequestsView.tsx",
    "src/components/CrewFriendsView.tsx",
    "src/components/CrewListView.tsx",
    "src/components/PastMonthHead.tsx",
    "src/components/PastDateTile.tsx",
    "src/components/DirectChatScreen.tsx",
    "src/components/CrewChatScreen.tsx",
    "src/components/TodayTab.tsx",
    "src/components/RoutesTab.tsx",
    "src/components/DiscoverTab.tsx",
    "src/components/GroupsTab.tsx",
    "src/components/LogbookTab.tsx",
    "src/components/LogMonthStrip.tsx",
    "src/components/MeTab.tsx",
    "src/components/GroupDiscussionTab.tsx",
    "src/components/GroupAboutTab.tsx",
    "src/components/GroupMembersTab.tsx",
    "src/components/GroupEventsTab.tsx",
    "src/components/GroupEventForm.tsx",
    "src/components/SettingsPrivacySheet.tsx",
    "src/components/SettingsDataSheet.tsx",
    "src/components/SettingsMenuSheet.tsx",
    "src/components/MenuSignposts.tsx",
    "src/components/LogClimbSheet.tsx",
    "src/components/ManageAreasSheet.tsx",
    "src/components/PrivacySheet.tsx",
    "src/components/OnboardingSheet.tsx",
    "src/components/GiveVouchSheet.tsx",
    "src/components/ObjectivesList.tsx",
    "src/components/GroupJoinQuestionsEditor.tsx",
    "src/components/DeleteAccountConfirm.tsx",
    "src/components/BlockedClimbersSheet.tsx",
    // 0519 (2026-11-23): the trip recap replaced App's inline Showed / No-show sheet, and the reply sheet is new; both
    // are App's overlays (recapId, tripReplyId), so the overlay guards must see them as App's code.
    "src/components/TripRecapSheet.tsx",
    "src/components/TripReplySheet.tsx",
    "src/components/ClimberProfileSheet.tsx",
    "src/components/DataRequestSheet.tsx",
    "src/components/AboutSheet.tsx",
    "src/components/FriendsSheet.tsx",
    "src/components/ReportUserSheet.tsx",
    "src/components/SettingsLegalSheet.tsx",
    "src/components/SettingsNotifsSheet.tsx",
    "src/components/CrewSafetyScreen.tsx",
  ],
  "RouteDetail.jsx": [
    "src/components/GradeTag.tsx",
    "src/components/PinNum.tsx",
    "src/components/TopoSwatch.tsx",
    "src/components/MediaImg.tsx",
    "src/components/CragWalkIn.tsx",
    "src/components/SaveOfflineChip.tsx",
    "src/components/TopoCaptionBox.tsx",
    "src/components/CRow.tsx",
    "src/components/EditIconButton.tsx",
    "src/components/GapNote.tsx",
    "src/components/TagChip.tsx",
    "src/components/RouteTagRow.tsx",
    "src/components/CragSafetyNotes.tsx",
    "src/components/RackBetaList.tsx",
    "src/components/PitchConsensus.tsx",
    "src/components/FloatPlanFold.tsx",
    "src/components/TopoCaption.tsx",
    "src/components/ClampText.tsx",
    "src/components/ClimateSeasonCard.tsx",
    "src/components/PhotoRow.tsx",
    "src/components/TopoStroke.tsx",
    "src/components/VarTag.tsx",
    "src/components/PinIcon.tsx",
    "src/components/TopoPinLegend.tsx",
    "src/components/TopoLineOverlay.tsx",
    "src/components/TopoVariantKey.tsx",
    "src/components/TopoPinKey.tsx",
    "src/components/TopoThumb.tsx",
    "src/components/TopoSlide.tsx",
    "src/components/EmptySection.tsx",
    "src/components/PitchPhotos.tsx",
    "src/components/CopyCoordButton.tsx",
    "src/components/TopoZoomPhoto.tsx",
    "src/components/TopoPhotoModal.tsx",
    "src/components/AccessFold.tsx",
    "src/components/CragRack.tsx",
    "src/components/CragLocationCard.tsx",
    "src/components/PairsWellWith.tsx",
    "src/components/WeatherIcon.tsx",
    "src/components/OvernightPermit.tsx",
    "src/components/CragFactRows.tsx",
    "src/components/CragFactSection.tsx",
    "src/components/WallNeighbours.tsx",
    "src/components/BoulderNeighbours.tsx",
    "src/components/RoadReports.tsx",
    "src/components/SummitLegsCard.tsx",
    "src/components/DescentLegStrip.tsx",
    "src/components/TripProfileCard.tsx",
    "src/components/Capped.tsx",
    "src/components/GradePicker.tsx",
    "src/components/RappelRow.tsx",
    "src/components/RappelTable.tsx",
    "src/components/PitchComments.tsx",
    "src/components/RouteGearEssentialsBox.tsx",
    "src/components/WaypointList.tsx",
    "src/components/RouteRackBox.tsx",
    "src/components/RouteGearCheck.tsx",
    "src/components/DiffRadar.tsx",
    "src/components/TrailheadCard.tsx",
    "src/components/ApproachPicker.tsx",
    "src/components/HourChartCard.tsx",
    "src/components/HourlyChart.tsx",
    "src/components/SeasonChart.tsx",
    "src/components/CampSite.tsx",
    "src/components/CampingPanel.tsx",
    "src/components/ApproachVariants.tsx",
    "src/components/TopoDrawer.tsx",
    "src/components/TopoSection.tsx",
    "src/components/RouteBreakdown.tsx",
    "src/components/BaseCheckinPanel.tsx",
    "src/components/ConsensusPanel.tsx",
    "src/components/SafetyMatrix.tsx",
    "src/components/ItineraryView.tsx",
    "src/components/Calculator.tsx",
    "src/components/TechStats.tsx",
    "src/components/WeatherPanel.tsx",
    "src/components/ConditionsScoreCard.tsx",
    "src/components/SuggestFix.tsx",
    "src/components/RoutePhotosTab.tsx",
    "src/components/RouteReportsTab.tsx",
    "src/components/RoutePartnersTab.tsx",
    "src/components/RouteSafetyTab.tsx",
    "src/components/RouteOverviewTab.tsx",
    "src/components/TypicalConditions.tsx", // moved out of RouteOverviewTab (expectEl) to the Conditions tab, 2026-12-02
    "src/components/RouteShareSheet.tsx",
    "src/components/RoutePhotoLightbox.tsx",
    // Not moved OUT of RouteDetail -- born 2026-12-16 for the photo gallery -- but registered so the guards that read
    // the route page (popup chrome, a11y names, scroll containment) see the swiper its photo tab and viewer draw.
    "src/components/PhotoSwiper.tsx",
    "src/components/RoutePlanTab.tsx",
  ],
};
// The pre-2026-10 name, kept because 21 guards import it. Same array, same meaning.
export const MOVED_FROM_CORE = MOVED["ClimbMatchCore.jsx"];
// Every moved file under every parent — for a scan that lists the three app files by name and must
// keep the components moved out of ANY of them in view (RouteDetail.jsx's since PR52, 2026-10-29).
export const MOVED_ALL = Object.values(MOVED).flat();

export function movedAsParentText(text, file = "a moved file") {
  const body = text.replace(/^import [^\n]*\n/gm, "");
  const n = (body.match(/^export default function /gm) || []).length;
  if (n !== 1) throw new Error(`${file}: expected exactly one "export default function", found ${n}`);
  return body.replace(/^export default function /m, "function ");
}
export const movedAsCoreText = movedAsParentText;

// For a guard that LIFTS code out of the stitched text and EVALUATES it (new Function): a moved
// component is TypeScript, and `(o: unknown)` does not run. Returns the code with its types
// stripped by esbuild (JS passes through unchanged). An expression is wrapped so it stays one.
export async function stripTypes(code, { expression = false } = {}) {
  const { transform } = await import("esbuild");
  const src = expression ? `(${code})` : code;
  const out = (await transform(src, { loader: "tsx", jsx: "preserve", minifyWhitespace: false })).code.trim();
  return expression ? out.replace(/;$/, "") : out;
}

// For a guard that BUNDLES core to execute or render it: an entry file exporting everything core
// exports PLUS each moved component under its old name (they are default exports now), so the
// bundle has the module shape it had before the moves and `mod.Inbox` still resolves. Written
// inside the checkout (react must resolve from its node_modules), pid-scoped; call cleanup().
export function coreModuleEntry(root = OWN_ROOT) {
  const p = path.join(root, `.core-entry-${process.pid}-${Math.random().toString(36).slice(2, 8)}.jsx`);
  const lines = [`export * from "./ClimbMatchCore.jsx";`];
  for (const f of MOVED["ClimbMatchCore.jsx"]) {
    if (!fs.existsSync(path.join(root, f))) throw new Error(`${f} is missing — it cannot be re-exported`);
    lines.push(`export { default as ${path.parse(f).name} } from "./${f}";`);
  }
  fs.writeFileSync(p, lines.join("\n") + "\n");
  return { path: p, cleanup: () => fs.rmSync(p, { force: true }) };
}

// For a guard that loops over a fixed list of app files which does NOT include the component
// folders: reading a parent through here keeps its moved components in view without scanning
// anything twice. (A guard that already walks lib/ and src/components/ sees them as component
// files and must keep reading the parent raw.)
export function readAppFile(abs) {
  const name = path.basename(abs);
  // lib/db.js is a re-export list since 2026-11-25; its code is in lib/db-*.js (readDbSource below).
  if (path.relative(OWN_ROOT, abs).replace(/\\/g, "/") === "lib/db.js") return readDbSource(OWN_ROOT);
  if (MOVED[name] && MOVED[name].length) return readParentSource(path.dirname(abs), name);
  // A parent inside lib/ (lib/DbAreaBrowser.jsx, PR65 on) is keyed by its path from the checkout root.
  const rel = path.relative(OWN_ROOT, abs).replace(/\\/g, "/");
  if (MOVED[rel] && MOVED[rel].length) return readParentSource(OWN_ROOT, rel);
  return fs.readFileSync(abs, "utf8");
}

// The checkout this module lives in — never another worktree's (check:script-roots).
const OWN_ROOT = path.resolve(path.dirname(fileURLToPath(new URL(import.meta.url))), "..", "..");
export function readParentSource(root = OWN_ROOT, parent = "ClimbMatchCore.jsx", guard = "a guard") {
  const parentP = path.join(root, parent);
  if (!fs.existsSync(parentP)) bail(guard, `${parent} is missing`);
  if (!MOVED[parent]) bail(guard, `${parent} is not a file components are registered as moved from`);
  let out = fs.readFileSync(parentP, "utf8");
  for (const f of MOVED[parent]) {
    const p = path.join(root, f);
    if (!fs.existsSync(p)) bail(guard, `${f} (a component moved out of ${parent}) is missing, so it would go unscanned`);
    // A parent that still USES what it extracted imports it back (core imports DiscBadge for
    // DiscBadges). Stitched verbatim, that import plus the moved body is a duplicate declaration
    // and Babel refuses the whole file — so the parent's own import of each moved file is dropped.
    out = out.replace(new RegExp(`^import [^\\n]* from "[^"\\n]*/${path.basename(f).replace(/\./g, "\\.")}";?\\n`, "m"), "");
    const movedText = fs.readFileSync(p, "utf8");
    // A parent that loads the component LAZILY (lib/lazyScreens.js, 2026-11-14) imports it by name
    // from there instead — `import { SuggestFix, … } from "./lib/lazyScreens.js"`. Drop that one
    // name from the braces too, or the stitched function is a duplicate declaration to Babel.
    const fn = (movedText.match(/^export default function (\w+)/m) || [])[1];
    if (fn) out = out.replace(/^import \{([^}\n]*)\} from ("[^"\n]*\/lazyScreens\.js");?$/gm, (line, names, from) => {
      const kept = names.split(",").map((s) => s.trim()).filter((s) => s && s !== fn);
      return kept.length ? `import { ${kept.join(", ")} } from ${from};` : "";
    });
    out += "\n" + movedAsParentText(movedText, f);
  }
  return out;
}
export function readCoreSource(root = OWN_ROOT, guard = "a guard") {
  return readParentSource(root, "ClimbMatchCore.jsx", guard);
}

// ── The data layer, as ONE text (maintainability audit, 2026-11-25) ─────────────────────────────
// lib/db.js used to be one 8,000-line file; it is now a re-export list, and the code lives in
// lib/db-<domain>.js. Dozens of guards read "lib/db.js" as TEXT (a regex over a hook, an AST walk
// for every .from("table")), and reading the re-export list would leave each of them looking at
// no code at all — blind, not red. So they read it through here: every lib/db-*.js in the order
// lib/db.js re-exports them, with their imports merged into one header (a domain's import of
// another domain dropped, since that code is inline below) so the result parses as one module,
// exactly as the old file did. A `// ── lib/db-x.js ──` line marks where each file starts, so a
// line a guard reports can be found: search for the marker, then the code.
//
//   readDbSource(root)   → the joined text
//   DB_DOMAIN_FILES(root) → the domain files, in order
export function dbDomainFiles(root = OWN_ROOT, guard = "a guard") {
  const barrel = path.join(root, "lib/db.js");
  if (!fs.existsSync(barrel)) bail(guard, "lib/db.js is missing");
  const text = fs.readFileSync(barrel, "utf8");
  const files = [...text.matchAll(/^\} from "\.\/(db-[\w-]+\.js)";$/gm)].map((m) => "lib/" + m[1]);
  // Fail closed: a barrel that re-exports nothing from a domain file means this reader sees no code.
  if (files.length < 10) bail(guard, `lib/db.js re-exports from only ${files.length} lib/db-*.js file(s) — the data layer cannot be read as one text`);
  const onDisk = fs.readdirSync(path.join(root, "lib")).filter((f) => /^db-[\w-]+\.js$/.test(f)).map((f) => "lib/" + f);
  const unlisted = onDisk.filter((f) => !files.includes(f));
  // A domain file with no public name is still code a guard must see; append it after the rest.
  return files.concat(unlisted.sort());
}
export function readDbSource(root = OWN_ROOT, guard = "a guard") {
  const files = dbDomainFiles(root, guard);
  const imports = new Map(); // source -> { def, named:Set }
  const bodies = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), "utf8");
    const body = text.replace(/^import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*"([^"]+)";?[ \t]*\n/gm, (_, def, named, src) => {
      if (/^\.\/db-[\w-]+\.js$/.test(src)) return "";
      if (!imports.has(src)) imports.set(src, { def: null, named: new Set() });
      const e = imports.get(src);
      if (def) e.def = def;
      for (const n of (named || "").split(",").map((s) => s.trim()).filter(Boolean)) e.named.add(n);
      return "";
    });
    bodies.push(`// ── ${f} ──\n` + body);
  }
  const head = [...imports].map(([src, e]) => `import ${[e.def, e.named.size ? `{ ${[...e.named].join(", ")} }` : null].filter(Boolean).join(", ")} from ${JSON.stringify(src)};`);
  const reexports = (fs.readFileSync(path.join(root, "lib/db.js"), "utf8").match(/^export \{[^}]*\} from "\.\/(?!db-)[^"]+";$/gm) || []);
  return head.join("\n") + "\n" + reexports.join("\n") + "\n" + bodies.join("\n");
}
