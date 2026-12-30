// React Query hooks over the Phase-0 schema (areas + routes).
// These are the fetch-on-demand equivalents of reading MOUNTAINS/ROUTES from the bundle.
//
// THIS FILE IS THE ONE IMPORT PATH. Since the maintainability audit (2026-11-25) the code lives in
// lib/db-<domain>.js, one file per area of the app; this file re-exports every public name, so every
// `import { … } from "./lib/db.js"` in the app is unchanged. To find a function: `grep -n "function NAME" lib/db-*.js`.
// Guards that read the data layer as TEXT read it through readDbSource() (scripts/lib/guard-sources.mjs),
// which joins this file and every lib/db-*.js, so a guard never reads only the re-export list.
//
export {
  preferNetworkReads, useDebouncedTerm,
} from "./db-shared.js";
export {
  useAreaChildren, useAreaRoutes, useAreasRoutes, CATALOG_STALE_MS, fetchRouteRow, useArea, useAreaPeakElevationsByIds,
  useAreaNamesByIds, stateIdOf, trailIdsOf, useAreaTrailsByIds, usePeakBranches, useAreaCardsByIds, useAreaEditRowsByIds,
} from "./db-catalog.js";
export {
  homeStatePath, regionOfPlace, regionAbbr, PLACE_REGION_LIST, knownRegion, groupRegionOf, splitTypedPlace,
  zipState, timeZoneStatePaths, useMyHomeStatePaths, findPlaces, usePlaceSearch, searchHomeTowns, useHomeTowns,
  ROUTE_PICK_LIM, searchRoutesFor, useRouteSearch,
} from "./db-search.js";
export {
  useAreaPath, useCragParkingAbove, useCragWalkInAbove, useAreaPaths, useAreaPathsBatch, useRoutesWithLists, useStateClassics, useCountries, useStates,
  fetchCragGuide, CRAG_GUIDE_MAX_ROUTES,
  fetchArea, fetchAreaBreadcrumb, fetchRouteArea, useSubtreeRoutes, useSubtreeRouteCount, useAreaSearch,
  useDeviceSearch, useDeviceSearchScope, searchCatalogAreas, useCatalogAreaSearch, useAreaPoint, areaSearchTotal,
  useNearbyPeaks, useBackupPeakAreas, useNearbyAreas, useAreaFootprint, useFirstObjectiveIdeas, useScopedWishlistRoutes, useRoutesByIds,
} from "./db-catalog-more.js";
export {
  useRouteContributions, useAreaContributions, useAreaClassics, useAreaClimbStats, useCragRegular,
  useAreaLoggedMonths, useAreaChildrenDiscCounts,
  useAreaChildrenGradeCounts, REMOVAL_NOTE, withdrawMyFieldEdit, withdrawMySunVotes, withdrawMyWaitingTrack, useRoutePairings,
  useRouteLoggedWith, useRouteLinkUps, useRoutePairs, deleteRoutePairing, useAreaTopContributors, useUserTopContribAreas, useLeaderboard, useRankBreakdown, useTopClimbs,
  useLogTagsForMe, respondToLogTag, submitAreaWarning, useAreaWarnings,
} from "./db-contributions.js";
export {
  useMyObjectives, useObjectivesOfUser, useMyObjectiveSavedAt, useMyDoneObjectives, reviveObjective, useMyCrewSafetyAnswers, useCrewAlignment, useCrewReadyIds,
  saveCrewSafetyAnswers, markCrewSafetyReady, useVerifiedUsers, usePartnerSignals, usePartnerCounts,
  useReliabilityOf, useCrewRecap, useTripReportsAboutMe, useMyTripRecaps, usePartnerGenders, usePartnerClimbGrades, usePartnerFreeUntil, useObjectiveCounts, saveObjective,
  removeObjective, useMyTargetDays, setTargetDayRow, useMySavedAreas, saveAreaRow, removeAreaRow, useCrewListings, useMyCrews, useCrewSharePreview,
  updateCrewRow, proposeCrewDay, resolveMapLink, rankCrewDay, unproposeCrewDay, handOverCrew,
  setPastCrewState, useCrewRides, setMyFloatFiling, setMyCrewRide, shareCrewItinerary, useCrewEmailInvites, deleteCrewEmailInvite, claimMyCrewEmailInvites,
  updateCrewMemberStatus, acceptCrewInvite, addCrewGearItem, assignCrewGear, setCrewGearCount, setCrewGearWanted,
  removeCrewGearItem, useCrewGearSync, pingCrewGear, removeCrewMember, withdrawCrewJoinRequest,
  withdrawCrewInvite, remindCrewInvitee, voteRemoveCrewMember, unvoteRemoveCrewMember, ackCrewDay, unackCrewDay, deleteCrewRow,
} from "./db-crews.js";
export {
  useDiscoverableProfiles, useMyZip, useZipCentroid, isUsernameFree, saveMyZip, useMyCondPrefs, saveMyCondPrefs,
  useMyTrackedLists, saveMyTrackedLists, useMyNotificationState, saveMyNotificationState, useClimberResume,
  saveClimberResume,
} from "./db-profile.js";
export {
  usePartnersNear, usePartnersByObjective, UNLISTABLE_AREA_TYPES, useMyPartnerAreas, savePartnerArea,
  addPartnerArea, removePartnerArea, useMyRouteListings, saveRouteListing, addRouteListing, removeRouteListing,
  usePartnersInAreas, usePartnersInArea, usePartnersForMyAreas, usePartnerAreaCounts, usePartnerAreaCount,
  usePartnerAreasOfUsers, useMatchObjectivesOfUsers, usePartnerRowsByIds, usePartnerSkills, usePartnerSkillDates, setDiscoverable, setPhotosPublic, useProfileSearch,
  useAreaAccessPoint, useMyCrewRequests, useMyCrewInvites, useCrewHasMessages, useMyContributions,
  useFullProfile, useProfilesByIds, fetchProfilesByIds,
} from "./db-partners.js";
export {
  dbRouteToCamel,
} from "./db-route-row.js";
export {
  useRouteTopos, useAreaTopos, useSavedMedia, useMediaSrc, useToggleSavedMedia, topoPhotoUrl, photoObjectPath,
  useAreaPhotoFeed, uploadAreaPhoto, uploadTopoPhoto, uploadProfilePhoto, saveProfilePhotos, uploadGroupPhoto,
  saveProfileAvatar, updateTopoAlt, updateTopoCaption, saveProfilePhotoAlts, removeProfilePhoto,
  savePinnedStates, removeProfileAvatar, uploadLogPhoto, submitRoutePhoto, usePhotoLikes, setPhotoLike,
} from "./db-photos.js";
export { removeUnusedPhotoFiles, photoStorageKey } from "./db-photo-files.js";
export {
  useMyFiledReports, useAdminQueueCounts, useMyPolicyAcceptance, acceptCurrentPolicy, reportContent,
  useMyStanding, fileAppeal, useRouteFieldConfidence, useContributionFields, useRouteRowsByIds,
  setRouteFieldConfidence, useFieldContributions, approveFieldContribution, rejectFieldContribution,
  useMyContributionStanding, useContributionStandings, setContributionStanding, fileRouteFlag, useOpenRouteFlags,
  resolveRouteFlag, useMyNotices, markNoticeRead, markNoticeUnread, deleteNotice,
  deleteRoutePhoto, updateRoutePhotoCaption, submitTopoLine, updateTopoLine, deleteTopoLine, deleteTopoPhoto,
  isAccountId, useSafetyReports, useSafetySuggestions, reviewUserReport, moderateContent, setAccountStanding, usePhotoReports,
  dismissPhotoReport, takeDownReportedPhoto, useSafetyAppeals,
} from "./db-moderation.js";
export {
  useMyLogPartnerNames, saveLogPartnerNames, useMyLogs, useMyLogConfirmations, useClimberReports, useUserLogs, fetchTripReportById,
  useAreaLatestReports, useAreaLatestReportRows, useFriendsActivity, useKudosGiven, useKudosReceived, takeBackKudosRow, useRecentReportsOnRoutes,
  useRouteReportCounts, ROUTE_REPORTS_CAP, useRouteTripReports, useRoutePrivateConditions,
  useObjectivePrivateLogs, PACK_REPORT_LIMIT, packRouteWithSnapshot, PACK_PHOTO_LIMIT, usePackMeta,
  usePackMetaStrict, useLogTrack, ROUTE_TRACKS_CAP, useRouteTracks, findImportCandidates, updateClimbLog,
  setAllMyTripReportVisibility, deleteClimbLog, useRouteHazardVotes, castHazardVote, useRouteDifficultyRatings,
  setDifficultyRating, useMyRouteRating, useRouteStarSummary, useRouteStats, recordRouteView, setRouteRating,
} from "./db-logs.js";
export {
  useMyConnections, respondToConnection, withdrawConnectionRequest, removeConnection,
  checkInAtRouteBase, withdrawBaseCheckin, useRouteBaseCheckins, useHeldBasePins, useBasePinMoves, useAdminBaseCheckins, resolveBasePinHold, usePeopleYouMayKnow, useMutualConnections,
  useMyBlocked, blockUser, unblockUser, useMyRestricted, restrictUser, unrestrictUser, useUserVouches,
  useClimberVouches, useVouchClimbsWith, useVouchableAmong, updateVouch, revokeVouch, setVouchHidden, verifyMyEmail, useVerificationRecords,
} from "./db-social.js";
export {
  CHAT_VIDEO_MAX_BYTES, CHAT_VIDEO_TYPES, chatVideoProblem, uploadChatVideo, useChatVideoUrl, fetchOlderCrewMessages, fetchMyDirectMessages, fetchOlderDirectMessages, markDmThreadRead,
  fetchCrewLastReads, useCrewLastMessages, countCrewUnread, markCrewRead, useMessageSearch, useMyConversationState, setConversationState,
} from "./db-messaging.js";
export {
  publicNameOf, fetchComments, useComments, editComment, deleteComment, setCommentLike,
  setCommentReaction, useCommentAlerts, commentThreadOf, fetchCommentPlace,
} from "./db-comments.js";
export {
  useMyGroups, useGroupById, DISCOVER_GROUPS_PAGE, useDiscoverGroups, useDiscoverGroupFacets,
  refreshGroupDiscovery, updateGroupSettings, deleteGroupRow, joinGroupRow, useGroupJoinRequests,
  useMyGroupInvites, requestToJoinGroup, joinGroupViaRpc, acceptGroupInvite, approveGroupMember,
  withdrawGroupJoinRequest, leaveGroupRow, removeGroupComment, setGroupVisibility, setGroupMemberRole,
  withdrawGroupInvite, removeGroupMember, approveAllGroupRequests, declineGroupRequest, useMyGroupDeclines,
  useGroupBans, banGroupMember, unbanGroupMember, transferGroupOwnership, useMyGroupPrefs, setGroupPrefs,
  useMyGroupPostSaves, setGroupPostSaved, useGroupReports, closeGroupReport, useGroupFeed,
  updateGroupPost, deleteGroupPost, setGroupPostReaction, useGroupEventsFor, useUpcomingGroupEventsInArea, deleteGroupEvent, deleteGroupEvents, updateGroupEvents, rsvpGroupEvent, declineGroupEventInvite,
  inviteToGroupEvent, useMyEventInvites, GROUP_FEED_MAX,
} from "./db-groups.js";
export {
  useMyLists, updateListRow, deleteListRow, usePublicLists, useSharedList, useMyItineraries, saveItineraryRow, deleteItineraryRow,
} from "./db-lists.js";
export {
  useIsAdmin, useRouteProposals, approveNewRoute, submitNewArea, useAreaProposals, submitAreaPlacementClaim, submitRoutePlacementClaim,
  useAreaPlacementClaims, resolveAreaPlacement, submitWallOrderSuggestion, useWallOrderSuggestions,
  useWallRoutesByAreaIds, resolveWallOrder, approveNewArea, rejectNewRoute, useProposalDuplicates,
  deleteMyAccount, useDataRequestQueue, setDataRequestStatus, useAccessibilityReportQueue,
  setAccessibilityReportStatus, fileAppFeedback, useAppFeedbackQueue, useAppRatingSummary, setAppFeedbackStatus,
  useGpsSubmissionQueue, reviewGpsSubmission, useCanReview, useModerationHistory, useFieldHistory,
  useDeskClimbers, useDeskClimber, setReviewer, withdrawApproval, useContributingAppeals, decideAppeal,
  useFieldLocks, useReviewWorklist, resolveWorklistItem, useDeskHealth, useAiVerdicts, useAreaWarningQueue, resolveAreaWarning,
  usePublicReportsForLeads, fileWorklistItem, useSystemHealth, approveSystemIncident, takeBackSystemFix, setSystemTeamPaused, useDataTeamActivity,
} from "./db-admin.js";
export { profileCols, PROFILE_NAME_COLS } from "./profileCols";

// A double tap on any of these must write ONCE: lib/inflight.js hands a second identical in-flight call the first call's promise.
import { once as __once } from "./inflight.js";
import { addComment as __addComment } from "./db-comments.js";
import { submitContribution as __submitContribution, submitReport as __submitReport, submitRoutePairing as __submitRoutePairing } from "./db-contributions.js";
import { createCrew as __createCrew, inviteToCrewByEmail as __inviteToCrewByEmail, addCrewMember as __addCrewMember, submitTripReport as __submitTripReport, replyToTripReport as __replyToTripReport } from "./db-crews.js";
import { createGroupRow as __createGroupRow, createGroupPost as __createGroupPost, createGroupEvents as __createGroupEvents, inviteToGroup as __inviteToGroup, fileGroupReport as __fileGroupReport } from "./db-groups.js";
import { createListRow as __createListRow } from "./db-lists.js";
import { createClimbLog as __createClimbLog, importClimbLogs as __importClimbLogs, giveKudosRow as __giveKudosRow } from "./db-logs.js";
import { sendCrewMessage as __sendCrewMessage, sendDirectMessage as __sendDirectMessage } from "./db-messaging.js";
import { giveVouch as __giveVouch, sendConnectionRequest as __sendConnectionRequest } from "./db-social.js";
import { fileAccessibilityReport as __fileAccessibilityReport, raiseDataRequest as __raiseDataRequest } from "./db-admin.js";
import { reportPhoto as __reportPhoto } from "./db-moderation.js";
export const addComment = __once("addComment", __addComment);
export const submitContribution = __once("submitContribution", __submitContribution);
export const submitReport = __once("submitReport", __submitReport);
export const createCrew = __once("createCrew", __createCrew);
export const inviteToCrewByEmail = __once("inviteToCrewByEmail", __inviteToCrewByEmail);
export const addCrewMember = __once("addCrewMember", __addCrewMember);
export const createGroupRow = __once("createGroupRow", __createGroupRow);
export const createGroupPost = __once("createGroupPost", __createGroupPost);
export const createGroupEvents = __once("createGroupEvents", __createGroupEvents);
export const inviteToGroup = __once("inviteToGroup", __inviteToGroup);
export const createListRow = __once("createListRow", __createListRow);
export const createClimbLog = __once("createClimbLog", __createClimbLog);
export const importClimbLogs = __once("importClimbLogs", __importClimbLogs);
export const sendCrewMessage = __once("sendCrewMessage", __sendCrewMessage);
export const sendDirectMessage = __once("sendDirectMessage", __sendDirectMessage);
export const giveVouch = __once("giveVouch", __giveVouch);
export const sendConnectionRequest = __once("sendConnectionRequest", __sendConnectionRequest);
export const giveKudosRow = __once("giveKudosRow", __giveKudosRow);
export const fileAccessibilityReport = __once("fileAccessibilityReport", __fileAccessibilityReport);
export const raiseDataRequest = __once("raiseDataRequest", __raiseDataRequest);
export const fileGroupReport = __once("fileGroupReport", __fileGroupReport);
export const reportPhoto = __once("reportPhoto", __reportPhoto);
export const submitTripReport = __once("submitTripReport", __submitTripReport);
export const replyToTripReport = __once("replyToTripReport", __replyToTripReport);
export const submitRoutePairing = __once("submitRoutePairing", __submitRoutePairing);
