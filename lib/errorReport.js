// Send an error the app hit to our own database (app_errors, 0399), so a crash on a climber's phone
// is known to somebody other than that climber.
//
// Three sources call it: AppErrorBoundary (a throw while rendering), and the window "error" and
// "unhandledrejection" listeners installed by installErrorReporting() (a throw in an event handler
// or a timer, and a rejected promise nobody caught — neither ever reaches an error boundary).
//
// What it sends, and nothing more: the error's message and stack, React's component stack for a
// render error, the page PATH (never the query string or hash, which can carry ids and tokens), the
// build (the hashed entry-script name, which changes with every deploy), the browser's user agent,
// and since 0694 WHICH SCREEN it happened on (the tab's own short name, "crew", "route:planner") and,
// for a read or a save the server refused or broke on, which one (the read's name in our code; the
// first word of what a save was doing, never a name a climber typed).
// The Privacy Policy says exactly this, under "What we collect".
//
// A FAILED READ OR SAVE IS REPORTED TOO (0694, kinds "read" and "save"): the Review desk's System map
// puts each on the part of the app it belongs to. A phone with no signal is not a fault and files
// nothing; neither does a save the server refused in words meant for the climber (lib/save.js).
//
// It must never make things worse. It never throws, it loads the database client lazily (so the
// entry chunk does not grow), it sends at most MAX_PER_SESSION reports and each distinct message
// once per page load, and it ignores what is not ours to fix: errors thrown by scripts from another
// origin (browser extensions, injected tools), a lazy screen whose file a deploy removed (main.jsx
// already reloads for that), and the browser's benign ResizeObserver notice.
const MAX_PER_SESSION = 10;
const sent = new Set();
let count = 0;

const IGNORE = /ResizeObserver loop|dynamically imported module|Importing a module script failed|error loading dynamically imported/i;
const NO_SIGNAL = /failed to fetch|load failed|network ?error|networkerror|network request failed|fetch failed/i;

// The screen the climber is on, set by App (the tab) and by the route page (its tab). A short name of ours.
let screen = null;
/** @param {string|null} name */
export function setErrorScreen(name) { screen = name && /^[a-z][a-z0-9:_-]{0,39}$/.test(name) ? name : null; }

function buildId() {
  try {
    const s = document.querySelector('script[type="module"][src*="assets/"]'); // "/assets/" in the app, "/review-assets/" on the Review desk
    return s ? s.getAttribute("src").split("/").pop() : "dev";
  } catch { return null; }
}

/**
 * @param {"render"|"error"|"rejection"|"read"|"save"} kind
 * @param {any} err
 * @param {string|null} [componentStack]
 * @param {string|null} [op] the read (its query key) or the save (one verb) that failed
 */
export function reportError(kind, err, componentStack, op) {
  try {
    const message = String((err && err.message) || err || "").trim();
    if (!message || IGNORE.test(message)) return;
    if (count >= MAX_PER_SESSION || sent.has(message)) return;
    sent.add(message);
    count++;
    const stack = err && typeof err.stack === "string" ? err.stack : null;
    const args = {
      p_kind: kind, p_message: message, p_stack: stack, p_component_stack: componentStack || null,
      p_path: window.location.pathname, p_build: buildId(), p_user_agent: navigator.userAgent,
    };
    const where = { p_screen: screen, p_op: op ? String(op).slice(0, 120) : null };
    import("./supabase.js").then(async ({ supabase, USE_DB }) => {
      if (!USE_DB || !supabase) return;
      const { error } = await supabase.rpc("file_app_error", { ...args, ...where });
      // A database from before 0694 has no such arguments: file it the old way so the report is not lost.
      if (error && error.code === "PGRST202") await supabase.rpc("file_app_error", args);
    }).catch(() => { /* reporting is best effort; a failure here has nowhere useful to go */ });
  } catch { /* never let the reporter throw */ }
}

const offline = (err) => (typeof navigator !== "undefined" && navigator.onLine === false) || NO_SIGNAL.test(String((err && err.message) || err || ""));

/** A read the server refused or broke on, after its retries. `queryKey` is the query's own key. @param {any} err @param {readonly unknown[]} queryKey */
export function reportFailedRead(err, queryKey) {
  if (offline(err)) return;
  const name = String((queryKey && queryKey[0]) || "").slice(0, 80);
  const m = String((err && err.message) || err || "").trim();
  if (!name || !m) return;
  reportError("read", { message: "Read failed (" + name + "): " + m + (err && err.code ? " [" + err.code + "]" : ""), stack: null }, null, name);
}

/** A save that failed for a reason that is not the climber's to fix. `what` is saveChange's couldnt. @param {any} err @param {string} what */
export function reportFailedSave(err, what) {
  if (offline(err)) return;
  const m = String((err && err.message) || err || "").trim();
  if (!m) return;
  // Only the verb: a few of these sentences end in a name ("remove Sam"), and a name is not ours to send.
  const verb = (String(what || "").trim().split(/\s+/)[0] || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 20);
  reportError("save", { message: "Save failed" + (verb ? " (" + verb + ")" : "") + ": " + m + (err && err.code ? " [" + err.code + "]" : ""), stack: null }, null, verb || null);
}

export function installErrorReporting() {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (e) => {
    // A cross-origin script's error arrives as a bare "Script error." with no filename we own.
    if (e.filename && !e.filename.startsWith(window.location.origin)) return;
    if (!e.error && /^Script error\.?$/.test(e.message || "")) return;
    reportError("error", e.error || e.message);
  });
  window.addEventListener("unhandledrejection", (e) => reportError("rejection", e.reason));
  installStallReporting();
}

// A FROZEN SCREEN IS NOT AN ERROR, so nothing above ever heard of one. Owner note 2026-11-26: "Sometimes the
// screen freezes when I click on groups that I have joined." No walk could make it happen (phone and desktop,
// guest and signed in, scripts/oneoff/probe-group-open-freeze.mjs), and app_errors had nothing to say. So the next
// one is written down where it happens: a stretch of STALL_MS or more in which the page could not respond is filed
// as an error naming how long it lasted and whether a popup was open, nothing the climber wrote. Browsers that
// support it only (Chrome, Edge, Android); Safari has no long-task timing. Same budget and once-per-message rule.
const STALL_MS = 2000;
function installStallReporting() {
  try {
    if (typeof PerformanceObserver === "undefined" || !(PerformanceObserver.supportedEntryTypes || []).includes("longtask")) return;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.duration < STALL_MS || document.visibilityState !== "visible") continue;
        const secs = Math.round(e.duration / 500) / 2; // to the half second, so repeats of one stall file once
        const popup = !!document.querySelector('[role="dialog"][aria-modal="true"]');
        reportError("error", { message: `Screen stalled ${secs} s${popup ? " with a popup open" : ""}`, stack: null });
      }
    }).observe({ type: "longtask", buffered: false });
  } catch { /* timing is best effort */ }
}
