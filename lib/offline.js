// lib/offline.js — the door to the offline store. IMPORT FROM HERE, never from lib/offlineStore.js.
//
// The store (downloads, the search over them, saved packs, photos and plans) is 34 kB nothing on the first screen needs
// before it is drawn, so it loads on the first call (cleanup item 16). Every function in it was already asynchronous, so
// a caller sees no difference. The service worker keeps its file on the phone with the rest of the app, so it opens with
// no signal. If the file cannot be loaded the call fails, as a failed read of the phone's storage does, and the next
// call tries again.
export { ROUTE_AREA_EMBED, savedAgo, rowGradeSystem, routeGainFt, routeTripKm, finderRowFilter } from "./offlineRows.js";

/** @typedef {typeof import("./offlineStore.js")} Store */
let extras = null, loading = null;
/** @returns {Promise<Store>} */
function store() {
  if (!loading) loading = import("./offlineStore.js").then(
    (m) => { if (extras) m.registerStateExtras(extras); return m; },
    (e) => { loading = null; throw e; });
  return loading;
}
/** lib/db-logs.js hands over what a state download saves beside its routes; it is passed on when the store loads. */
export function registerStateExtras(fn) { extras = fn; if (loading) loading.then((m) => m.registerStateExtras(fn), () => {}); }
export function warmDeviceSearch() { store().then((m) => m.warmDeviceSearch(), () => {}); }

/** @type {Store["downloadStateOffline"]} */
export const downloadStateOffline = async (...a) => (await store()).downloadStateOffline(...a);
/** @type {Store["refreshDownloadedStates"]} */
export const refreshDownloadedStates = async (...a) => (await store()).refreshDownloadedStates(...a);
/** @type {Store["isFreshLocalArea"]} */
export const isFreshLocalArea = async (...a) => (await store()).isFreshLocalArea(...a);
/** @type {Store["localSubtreeRouteCount"]} */
export const localSubtreeRouteCount = async (...a) => (await store()).localSubtreeRouteCount(...a);
/** @type {Store["removeStateOffline"]} */
export const removeStateOffline = async (...a) => (await store()).removeStateOffline(...a);
/** @type {Store["offlineAreaChildren"]} */
export const offlineAreaChildren = async (...a) => (await store()).offlineAreaChildren(...a);
/** @type {Store["offlineArea"]} */
export const offlineArea = async (...a) => (await store()).offlineArea(...a);
/** @type {Store["offlineAreaRoutes"]} */
export const offlineAreaRoutes = async (...a) => (await store()).offlineAreaRoutes(...a);
/** @type {Store["offlineStates"]} */
export const offlineStates = async (...a) => (await store()).offlineStates(...a);
/** @type {Store["offlineDownloads"]} */
export const offlineDownloads = async (...a) => (await store()).offlineDownloads(...a);
/** @type {Store["packRouteOffline"]} */
export const packRouteOffline = async (...a) => (await store()).packRouteOffline(...a);
/** @type {Store["savePackSnapshot"]} */
export const savePackSnapshot = async (...a) => (await store()).savePackSnapshot(...a);
/** @type {Store["offlinePackContribs"]} */
export const offlinePackContribs = async (...a) => (await store()).offlinePackContribs(...a);
/** @type {Store["offlinePackReports"]} */
export const offlinePackReports = async (...a) => (await store()).offlinePackReports(...a);
/** @type {Store["offlinePackTracks"]} */
export const offlinePackTracks = async (...a) => (await store()).offlinePackTracks(...a);
/** @type {Store["offlinePackArea"]} */
export const offlinePackArea = async (...a) => (await store()).offlinePackArea(...a);
/** @type {Store["offlinePackSiblings"]} */
export const offlinePackSiblings = async (...a) => (await store()).offlinePackSiblings(...a);
/** @type {Store["offlinePackRouteAreaRow"]} */
export const offlinePackRouteAreaRow = async (...a) => (await store()).offlinePackRouteAreaRow(...a);
/** @type {Store["offlinePackProfiles"]} */
export const offlinePackProfiles = async (...a) => (await store()).offlinePackProfiles(...a);
/** @type {Store["packMeta"]} */
export const packMeta = async (...a) => (await store()).packMeta(...a);
/** @type {Store["packMetaStrict"]} */
export const packMetaStrict = async (...a) => (await store()).packMetaStrict(...a);
/** @type {Store["unpackRouteOffline"]} */
export const unpackRouteOffline = async (...a) => (await store()).unpackRouteOffline(...a);
/** @type {Store["packedRouteIds"]} */
export const packedRouteIds = async (...a) => (await store()).packedRouteIds(...a);
/** @type {Store["offlineRoutesByIds"]} */
export const offlineRoutesByIds = async (...a) => (await store()).offlineRoutesByIds(...a);
/** @type {Store["savedAreaIds"]} */
export const savedAreaIds = async (...a) => (await store()).savedAreaIds(...a);
/** @type {Store["saveAreaIds"]} */
export const saveAreaIds = async (...a) => (await store()).saveAreaIds(...a);
/** @type {Store["savedAreasSynced"]} */
export const savedAreasSynced = async (...a) => (await store()).savedAreasSynced(...a);
/** @type {Store["savedObjDates"]} */
export const savedObjDates = async (...a) => (await store()).savedObjDates(...a);
/** @type {Store["saveObjDates"]} */
export const saveObjDates = async (...a) => (await store()).saveObjDates(...a);
/** @type {Store["objDatesSynced"]} */
export const objDatesSynced = async (...a) => (await store()).objDatesSynced(...a);
/** @type {Store["saveUnsentObjDates"]} */
export const saveUnsentObjDates = async (...a) => (await store()).saveUnsentObjDates(...a);
/** @type {Store["deviceTargetDayState"]} */
export const deviceTargetDayState = async (...a) => (await store()).deviceTargetDayState(...a);
/** @type {Store["dropUnsentObjDates"]} */
export const dropUnsentObjDates = async (...a) => (await store()).dropUnsentObjDates(...a);
/** @type {Store["markObjDatesSynced"]} */
export const markObjDatesSynced = async (...a) => (await store()).markObjDatesSynced(...a);
/** @type {Store["savedFloatPlan"]} */
export const savedFloatPlan = async (...a) => (await store()).savedFloatPlan(...a);
/** @type {Store["saveFloatPlan"]} */
export const saveFloatPlan = async (...a) => (await store()).saveFloatPlan(...a);
/** @type {Store["listFloatPlans"]} */
export const listFloatPlans = async (...a) => (await store()).listFloatPlans(...a);
/** @type {Store["deleteFloatPlan"]} */
export const deleteFloatPlan = async (...a) => (await store()).deleteFloatPlan(...a);
/** @type {Store["cacheItineraries"]} */
export const cacheItineraries = async (...a) => (await store()).cacheItineraries(...a);
/** @type {Store["cachedItineraries"]} */
export const cachedItineraries = async (...a) => (await store()).cachedItineraries(...a);
/** @type {Store["offlineSubtreeRoutes"]} */
export const offlineSubtreeRoutes = async (...a) => (await store()).offlineSubtreeRoutes(...a);
/** @type {Store["offlineSubtreeRouteCount"]} */
export const offlineSubtreeRouteCount = async (...a) => (await store()).offlineSubtreeRouteCount(...a);
/** @type {Store["offlineAreaSearch"]} */
export const offlineAreaSearch = async (...a) => (await store()).offlineAreaSearch(...a);
/** @type {Store["offlineAreasByIds"]} */
export const offlineAreasByIds = async (...a) => (await store()).offlineAreasByIds(...a);
/** @type {Store["offlineAreaNamesByIds"]} */
export const offlineAreaNamesByIds = async (...a) => (await store()).offlineAreaNamesByIds(...a);
/** @type {Store["offlineAreaTrailsByIds"]} */
export const offlineAreaTrailsByIds = async (...a) => (await store()).offlineAreaTrailsByIds(...a);
/** @type {Store["saveMediaOffline"]} */
export const saveMediaOffline = async (...a) => (await store()).saveMediaOffline(...a);
/** @type {Store["removeMediaOffline"]} */
export const removeMediaOffline = async (...a) => (await store()).removeMediaOffline(...a);
/** @type {Store["savedMediaList"]} */
export const savedMediaList = async (...a) => (await store()).savedMediaList(...a);
/** @type {Store["mediaObjectUrl"]} */
export const mediaObjectUrl = async (...a) => (await store()).mediaObjectUrl(...a);
/** @type {Store["offlineSavedTopos"]} */
export const offlineSavedTopos = async (...a) => (await store()).offlineSavedTopos(...a);
/** @type {Store["deviceSearchScope"]} */
export const deviceSearchScope = async (...a) => (await store()).deviceSearchScope(...a);
/** @type {Store["deviceAreaSearch"]} */
export const deviceAreaSearch = async (...a) => (await store()).deviceAreaSearch(...a);
/** @type {Store["deviceRouteSearch"]} */
export const deviceRouteSearch = async (...a) => (await store()).deviceRouteSearch(...a);
