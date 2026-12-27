// The screens App (ClimbMatch.jsx) loads on demand, moved here from the top of ClimbMatch.jsx (PR61
// of the component extraction) so the tab bodies lifted out of App's render into src/components/
// share ONE lazy() object per screen with App, rather than each declaring its own.
import { lazy, Suspense, createElement, useState } from "react";

export const RouteDetail = lazy(() => import("../RouteDetail.jsx"));
// Three screens moved out of the first-paint bundle (see lib/<Name>.jsx). None is on the
// Home tab, so a climber pays for them only when they open Partners, Ranks or Join a crew.
export const PartnerSearch = lazy(() => import("./PartnerSearch.jsx"));
export const Leaderboards = lazy(() => import("./Leaderboards.jsx"));
// Six more, same reasoning: none renders on Home. The overlays fall back to a portalled scrim
// rather than an inline skeleton, since they draw over the screen rather than in it.
export const CrewCard = lazy(() => import("./CrewCard.jsx"));
// The listing sheet both Partners surfaces open (List me at <crag>, Listed areas). Preloaded with the tab
// screens below: fetched only on the tap, a deploy since the page opened had removed its file, and the
// one reload that answers that (main.jsx) dropped the climber on the Climbs tab (owner, 2026-11-18).
const loadMyPartnerAreas = () => import("./MyPartnerAreas.jsx");
export const MyPartnerAreas = lazy(loadMyPartnerAreas);
export const StartCrewSheet = lazy(() => import("./StartCrewSheet.jsx"));
export const CreateCrewSheet = lazy(() => import("../src/components/CreateCrewSheet.tsx"));
export const ListsManager = lazy(() => import("./ListsManager.jsx"));
export const EditProfileScreen = lazy(() => import("./EditProfileScreen.jsx"));
// Eleven more, none on Home: the full-screen views (legal, calendar, inbox), the Logbook's
// climbs list and the crew safety plan fall back to a skeleton; the pop-ups to a portalled scrim.
export const LegalView = lazy(() => import("./LegalView.jsx"));
export const Calendar = lazy(() => import("./Calendar.jsx"));
export const Inbox = lazy(() => import("./Inbox.jsx"));
export const MyAscents = lazy(() => import("./MyAscents.jsx"));
export const SafetyTab = lazy(() => import("./SafetyTab.jsx"));
export const FloatPlans = lazy(() => import("./FloatPlans.jsx"));
export const Help = lazy(() => import("./Help.jsx"));
export const FriendsList = lazy(() => import("./FriendsList.jsx"));
export const GiveVouch = lazy(() => import("./GiveVouch.jsx"));
export const Onboarding = lazy(() => import("./Onboarding.jsx"));
export const ShareCard = lazy(() => import("./ShareCard.jsx"));
export const NotifPanel = lazy(() => import("./NotifPanel.jsx"));
export const AddRoute = lazy(() => import("./AddRoute.jsx"));
export const AreaSuggestFix = lazy(() => import("./AreaSuggestFix.jsx"));
export const AddArea = lazy(() => import("./AddArea.jsx"));
export const LogAscent = lazy(() => import("./LogAscent.jsx"));
export const TripReport = lazy(() => import("./TripReport.jsx"));
// The Fire map (lib/FireMap.jsx) is its own full-screen view over live federal
// wildfire + fire-weather data. Lazy because it pulls in nothing the rest of the
// app needs, and because most sessions never open it.
export const FireMap = lazy(() => import("./FireMap.jsx"));

// Seven tab bodies and sheets that are not on Today (the tab the app opens on), moved out of the
// first-paint bundle 2026-11-14 (owner: "anything else we can speed up in the app for users?"). Each
// carries its own Suspense, so the render sites in ClimbMatch.jsx are unchanged. The chunks are
// fetched while the browser is idle after the first screen paints (preloadTabScreens), so a tab
// switch normally finds them loaded and the empty fallback is never seen.
const tabLoaders = {
  LogbookTab: () => import("../src/components/LogbookTab.tsx"),
  MeTab: () => import("../src/components/MeTab.tsx"),
  GroupsTab: () => import("../src/components/GroupsTab.tsx"),
  CrewListView: () => import("../src/components/CrewListView.tsx"),
  CrewRequestsView: () => import("../src/components/CrewRequestsView.tsx"),
  Resume: () => import("../src/components/Resume.tsx"),
  SettingsPrivacySheet: () => import("../src/components/SettingsPrivacySheet.tsx"),
};
// A lazy component that brings its own Suspense (empty fallback), for render sites that cannot
// easily be wrapped. preloadWhenIdle starts the chunk download once the browser is idle.
//
// ONCE ITS CHUNK HAS ARRIVED IT IS DRAWN DIRECTLY, with no Suspense (2026-12-26). React.lazy
// suspends on a component's FIRST render even when the file is already downloaded (the import's
// promise settles a tick later), so every preloaded screen still opened with one empty frame. Now
// the loader remembers the component it resolved to, and a screen mounted after that renders in the
// same pass as the tap. Which path a mount takes is fixed for that mount's life (useState): were it
// to switch from the lazy element to the direct one mid-life, React would see a different element
// type, remount the screen and drop whatever the climber had typed into it.
export function suspended(load) {
  let Ready = null;
  const once = () => load().then((m) => { Ready = m.default; return m; });
  const L = lazy(once);
  function LazyScreen(props) {
    const [Direct] = useState(() => Ready);
    return Direct ? createElement(Direct, props) : createElement(Suspense, { fallback: null }, createElement(L, props));
  }
  LazyScreen.preload = once;
  return LazyScreen;
}
export function preloadWhenIdle(load) {
  if (typeof window === "undefined") return;
  const go = () => { load().catch(() => {}); };
  if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
}
export const LogbookTab = suspended(tabLoaders.LogbookTab);
export const MeTab = suspended(tabLoaders.MeTab);
export const GroupsTab = suspended(tabLoaders.GroupsTab);
export const CrewListView = suspended(tabLoaders.CrewListView);
export const CrewRequestsView = suspended(tabLoaders.CrewRequestsView);
export const Resume = suspended(tabLoaders.Resume);
export const SettingsPrivacySheet = suspended(tabLoaders.SettingsPrivacySheet);
const tabScreens = [LogbookTab, MeTab, GroupsTab, CrewListView, CrewRequestsView, Resume, SettingsPrivacySheet];

// THIRTY-THREE POP-UPS AND SHEETS THAT OPEN ONLY ON A TAP, moved out of the first-paint bundle
// 2026-12-26 (owner: "architecture improvements we can make"). The main chunk had grown from 1,555 KB
// to 1,822 KB in the six weeks since the seven screens above left it, and these were App's own eager
// imports that no first screen draws: the Settings sheets, an open group's tabs, the log, vouch,
// report and invite sheets, another climber's profile. Each is its own chunk, fetched one after
// another, four at a time, once the tab screens are in (preloadTabScreens), so a tap normally finds it
// downloaded.
//
// NOT here, on purpose: the two chat screens (App scrolls them to the newest message through a ref
// in the same pass that opens them, so they must render in that pass), TripRecapSheet (App reads a
// constant from its file, which keeps the file in the main chunk anyway), and anything Home draws.
// A new pop-up App opens on a tap belongs in this list, not in a plain import at the top of App:
// the build fails when the main chunk passes its budget (scripts/lib/vite-entry-budget.mjs).
export const LogImportSheet = suspended(() => import("../src/components/LogImportSheet.tsx"));
export const GroupDiscussionTab = suspended(() => import("../src/components/GroupDiscussionTab.tsx"));
export const GroupEventForm = suspended(() => import("../src/components/GroupEventForm.tsx"));
export const GroupMembersTab = suspended(() => import("../src/components/GroupMembersTab.tsx"));
export const GroupAboutTab = suspended(() => import("../src/components/GroupAboutTab.tsx"));
export const GroupEventsTab = suspended(() => import("../src/components/GroupEventsTab.tsx"));
export const GroupCrewPicker = suspended(() => import("../src/components/GroupCrewPicker.tsx"));
export const CrewFriendsView = suspended(() => import("../src/components/CrewFriendsView.tsx"));
export const LogClimbSheet = suspended(() => import("../src/components/LogClimbSheet.tsx"));
export const SettingsDataSheet = suspended(() => import("../src/components/SettingsDataSheet.tsx"));
export const SettingsNotifsSheet = suspended(() => import("../src/components/SettingsNotifsSheet.tsx"));
export const SettingsMenuSheet = suspended(() => import("../src/components/SettingsMenuSheet.tsx"));
export const SettingsLegalSheet = suspended(() => import("../src/components/SettingsLegalSheet.tsx"));
export const PrivacySheet = suspended(() => import("../src/components/PrivacySheet.tsx"));
export const Contributions = suspended(() => import("../src/components/Contributions.tsx"));
export const ManageAreasSheet = suspended(() => import("../src/components/ManageAreasSheet.tsx"));
export const PostClimbSheet = suspended(() => import("../src/components/PostClimbSheet.tsx"));
export const AreaTree = suspended(() => import("../src/components/AreaTree.tsx"));
export const TripReplySheet = suspended(() => import("../src/components/TripReplySheet.tsx"));
export const GiveVouchSheet = suspended(() => import("../src/components/GiveVouchSheet.tsx"));
export const CrewInviteModal = suspended(() => import("../src/components/CrewInviteModal.tsx"));
export const DataRequestSheet = suspended(() => import("../src/components/DataRequestSheet.tsx"));
export const ConnectModal = suspended(() => import("../src/components/ConnectModal.tsx"));
export const BlockedClimbersSheet = suspended(() => import("../src/components/BlockedClimbersSheet.tsx"));
export const SunCorrect = suspended(() => import("../src/components/SunCorrect.tsx"));
export const AboutSheet = suspended(() => import("../src/components/AboutSheet.tsx"));
export const DeleteAccountConfirm = suspended(() => import("../src/components/DeleteAccountConfirm.tsx"));
export const CrewSafetyScreen = suspended(() => import("../src/components/CrewSafetyScreen.tsx"));
export const ReportUserSheet = suspended(() => import("../src/components/ReportUserSheet.tsx"));
export const YearInClimbing = suspended(() => import("../src/components/YearInClimbing.tsx"));
export const ClimberProfileSheet = suspended(() => import("../src/components/ClimberProfileSheet.tsx"));
export const FriendsSheet = suspended(() => import("../src/components/FriendsSheet.tsx"));
export const LogRoutePicker = suspended(() => import("../src/components/LogRoutePicker.tsx"));
// One skill's card, opened from a skill's name on a profile (SkillGuideLink). It brings lib/skillGuides.js, 78 KB
// of text no first screen reads, which is why it is here and SkillGuideLink asks lib/skillGuideKeys.js instead.
export const SkillGuideSheet = suspended(() => import("../src/components/SkillGuideSheet.tsx"));
const overlayScreens = [SkillGuideSheet, LogImportSheet, GroupDiscussionTab, GroupEventForm, GroupMembersTab, GroupAboutTab, GroupEventsTab, GroupCrewPicker, CrewFriendsView, LogClimbSheet, SettingsDataSheet, SettingsNotifsSheet, SettingsMenuSheet, SettingsLegalSheet, PrivacySheet, Contributions, ManageAreasSheet, PostClimbSheet, AreaTree, TripReplySheet, GiveVouchSheet, CrewInviteModal, DataRequestSheet, ConnectModal, BlockedClimbersSheet, SunCorrect, AboutSheet, DeleteAccountConfirm, CrewSafetyScreen, ReportUserSheet, YearInClimbing, ClimberProfileSheet, FriendsSheet, LogRoutePicker];
// The route page's Suggest-a-fix form (88 KB, the largest piece of the RouteDetail chunk) renders
// only once a climber taps it. RouteDetail calls preloadSuggestFix when its chunk loads, so the
// form downloads while the browser is idle and the tap normally finds it ready.
const loadSuggestFix = () => import("../src/components/SuggestFix.tsx");
export const SuggestFix = suspended(loadSuggestFix);
export function preloadSuggestFix() { preloadWhenIdle(SuggestFix.preload); }
let preloaded = false;
export function preloadTabScreens() {
  if (preloaded || typeof window === "undefined") return;
  preloaded = true;
  // A failed preload is harmless: the tab's own lazy() retries on open, and main.jsx's
  // vite:preloadError handler reloads onto the new build if a deploy replaced the chunk.
  // Through each screen's own preload, so the loaded component is remembered and the first open
  // draws without a Suspense frame (see suspended).
  for (const S of tabScreens) preloadWhenIdle(S.preload);
  preloadWhenIdle(loadMyPartnerAreas);
  preloadOverlaysInTurn();
}
// The pop-ups, FOUR AT A TIME and after the tab screens: thirty-three requests at once would compete
// with the first screen's own data reads on a phone. Skipped when the climber's browser asks for
// reduced data use (Save-Data); each sheet then downloads on its first tap instead. A plain timer
// paces the groups, not requestIdleCallback: measured in a busy tab, one idle callback per sheet
// took minutes to reach the last of them.
function preloadOverlaysInTurn() {
  const conn = typeof navigator !== "undefined" ? navigator.connection : null;
  if (conn && conn.saveData) return;
  let i = 0;
  const next = () => {
    // No signal: stop here. A failed import() fires vite:preloadError, which main.jsx answers by reloading the
    // page (its fix for a tab older than the last deploy), and a reload mid-use loses whatever was being typed.
    // Each sheet still downloads on its first tap. main.jsx's own prefetch makes the same check.
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const group = overlayScreens.slice(i, i + 4);
    i += 4;
    if (!group.length) return;
    Promise.all(group.map((S) => S.preload().catch(() => {}))).then(() => setTimeout(next, 150));
  };
  setTimeout(next, 3000);
}
