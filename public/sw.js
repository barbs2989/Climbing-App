// Network-first app-shell cache: online users always get the latest deploy;
// only a genuinely offline request falls back to whatever was cached last.
// Deliberately does NOT touch cross-origin requests (Supabase, map tiles, images) —
// those aren't part of the app shell and shouldn't be cached here. ONE exception: the pinned
// Leaflet files (see the fetch handler), without which no map opens offline. Offline map TILES
// live in IndexedDB (lib/offlineTiles.js), never here: `activate` below deletes other caches.
const SHELL_CACHE = "climbmatch-shell-v1";

// Vite emits content-hashed asset names, so every deploy produces a completely new set of
// URLs and the previous set can never be requested again. Nothing evicted them: the
// `activate` handler below only deletes caches whose NAME differs from SHELL_CACHE, and that
// name is a constant — so it has never deleted anything. `sw.js` is also byte-identical
// across deploys, so the browser never sees a new worker and `activate` runs once, ever;
// pruning there would fire a single time and never again.
//
// Measured while fixing this: ~2 MB of assets per deploy, 34 successful deploys in one
// working day. That is tens of MB of permanently unreachable bytes on a phone, and it grows
// without bound — eventually large enough that the browser evicts the whole origin's storage
// under quota pressure, taking the useful entries with it.
//
// So the prune runs on navigation instead, which happens on every load. The entry bundle's
// hashed filename identifies the deploy: when it changes, every cached asset belongs to the
// previous deploy and is dead by definition, so the whole /assets/ set goes.
const GENERATION_KEY = "__shell_generation__";
const ASSET_RE = /assets\/index-[A-Za-z0-9_-]+\.js/;

// Returns true when it actually pruned, i.e. this is a deploy the client has not seen. The
// caller uses that to re-precache: pruning drops every lazy chunk too, and without a refill
// the offline set would silently degrade to "whatever you happened to visit" after a deploy.
async function pruneIfNewDeploy(html) {
  const found = html.match(ASSET_RE);
  if (!found) return false; // not the app shell, or markup we don't recognise — leave the cache alone
  const cache = await caches.open(SHELL_CACHE);
  const marker = new URL(GENERATION_KEY, self.registration.scope).toString();
  const prev = await cache.match(marker);
  if (prev && (await prev.text()) === found[0]) return false; // same deploy, nothing to do

  // Record the new generation FIRST, so a reload racing this can't prune twice.
  await cache.put(marker, new Response(found[0]));
  const keys = await cache.keys();
  await Promise.all(
    keys
      .filter((k) => k.url !== marker && new URL(k.url).pathname.includes("/assets/"))
      .map((k) => cache.delete(k))
  );
  // Two cases delete assets belonging to the CURRENT deploy rather than an old one:
  //   - the first navigation after this ships, when there is no marker yet and every entry
  //     is therefore treated as stale (guaranteed, once per client);
  //   - an asset that lands mid-prune (a race, rare).
  // Both cost one redundant fetch and nothing else. The strategy is network-first, so
  // correctness never depends on the cache, the client is provably online here (the HTML
  // fetch just succeeded), and each asset is re-cached the next time it is requested. Paying
  // ~2 MB once to reclaim tens of MB of unreachable bytes is the right way round.
}

// Every /assets/ URL the shell references, plus the lazily-imported chunks those pull in.
//
// The lazy chunks matter more than they look. RouteDetail and DbAreaBrowser only load on
// demand, so before this they were cached only if you had already visited that screen while
// online — and a climber downloads a state precisely so they can read route beta at the
// trailhead. Download Washington, never open a route page before losing signal, and the one
// screen the download exists for failed to load.
//
// Discovered by crawling, never a hardcoded list: Vite content-hashes every chunk name, so a
// list would rot on the next deploy and fail silently. The entry bundle references its chunks
// as "./Name-hash.js" string literals; those chunks reference further ones (RouteDetail pulls
// in GpsSubmissionModal), so this walks to a fixed point rather than one level.
//
// Bounded by `seen`, so a cycle cannot loop, and by MAX_DEPTH as a backstop against a bundler
// output shape that makes the regex match something unexpected. Each fetch is independently
// caught: one missing chunk must not abandon the rest.
const FONT_FILES = ["barlow-condensed-latin-600-normal.woff2", "barlow-condensed-latin-ext-600-normal.woff2", "barlow-condensed-latin-700-normal.woff2", "barlow-condensed-latin-ext-700-normal.woff2", "ibm-plex-mono-latin-600-normal.woff2", "ibm-plex-mono-latin-ext-600-normal.woff2"];
const CHUNK_RE = /"\.\/([A-Za-z0-9_.-]+\.js)"/g;
const MAX_DEPTH = 6;

async function precacheShellAssets(html, cache) {
  const seen = new Set();
  // Default cache mode, not "reload": the page just fetched these, so this normally costs
  // nothing beyond a memory/disk-cache read. Only the HTML needs to bypass the HTTP cache.
  const take = async (url) => {
    if (seen.has(url)) return null;
    seen.add(url);
    try {
      const r = await fetch(url);
      if (!r || !r.ok) return null;
      await cache.put(url, r.clone());
      return /\.js(\?|$)/.test(url) ? await r.text() : null;
    } catch (e) { return null; }
  };

  const fromHtml = [...new Set(Array.from(html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g), (m) => m[1]))]
    .map((u) => new URL(u, self.registration.scope).toString());
  let frontier = (await Promise.all(fromHtml.map(async (u) => [u, await take(u)]))).filter(([, t]) => t);

  for (let depth = 0; depth < MAX_DEPTH && frontier.length; depth++) {
    const next = [];
    for (const [from, text] of frontier) {
      // Resolve against the referring asset, not the scope — "./x.js" is relative to /assets/.
      for (const m of text.matchAll(CHUNK_RE)) next.push(new URL(m[1], from).toString());
    }
    const fetched = await Promise.all([...new Set(next)].map(async (u) => [u, await take(u)]));
    frontier = fetched.filter(([, t]) => t);
  }
  return seen.size;
}

self.addEventListener("install", (event) => {
  self.skipWaiting();

  // Precache the shell now, rather than waiting for requests to pass through the fetch
  // handler below. This worker is registered on the page's `load` event, which is AFTER
  // index.html and the entry bundle have already been fetched — so on a first visit those
  // two never reach the handler and never get cached. Measured before this: the app needed
  // TWO online visits before it would open with no signal.
  //
  //   1. first visit online     body=568  cached: 1 lazy chunk only
  //   2. next open OFFLINE      body=177  net::ERR_FAILED — the app does not open
  //   3. second visit online    body=568  cached: index.html + entry bundle + 5 more
  //   4. OFFLINE after 2 online body=568  works
  //
  // That defeats the downloaded-state catalog outright: a climber downloads Washington on
  // the visit they install on, opens the app at the trailhead, and gets a dead page — the
  // routes are sitting in IndexedDB with no shell able to read them.
  //
  // Best-effort by design. Every step is caught: the strategy is network-first, so failing
  // to precache costs nothing an online user would notice, and a worker that threw here
  // would fail to install and leave them with no offline support at all.
  event.waitUntil(
    (async () => {
      try {
        // cache: "reload" so this is the live deploy, not whatever the HTTP cache holds.
        const res = await fetch(self.registration.scope, { cache: "reload" });
        if (!res || !res.ok) return;
        const html = await res.clone().text();
        // Runs before the puts below, and writes the generation marker as a side effect, so
        // the first navigation sees a matching marker and does not immediately prune away
        // everything just precached (a missing marker means "all assets are stale").
        await pruneIfNewDeploy(html);
        const cache = await caches.open(SHELL_CACHE);
        await cache.put(self.registration.scope, res);
        await precacheShellAssets(html, cache);
        // The six font files (lib/fonts.js, declared in index.html) and the contour texture
        // (public/topo.svg, lib/ScreenHero.jsx). They sit outside /assets/, so
        // the walk above never sees them, and the latin-ext ones are only requested when a name
        // needs them: without this a climber offline would get the fallback font for exactly the
        // names that need the extended set. Best-effort like everything else here.
        await Promise.all(FONT_FILES.map((f) => "fonts/" + f).concat(["topo.svg"]).map((p) => fetch(new URL(p, self.registration.scope).toString())
          .then((r) => (r && r.ok ? cache.put(r.url, r) : null)).catch(() => null)));
      } catch (e) {
        /* offline or a failed fetch during install — nothing to precache, carry on */
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // THE ONE CROSS-ORIGIN EXCEPTION: Leaflet, so a packed climb's map opens with no signal
  // (lib/offlineTiles.js holds the tiles; lib/mapKit.jsx warmLeafletOffline() fetches these when
  // a climb is packed). Version-pinned cdnjs files with an integrity hash the page checks, so a
  // cached copy can only ever be the exact bytes it asked for. Network-first, like the shell.
  // Kept in SHELL_CACHE outside /assets/, so the per-deploy prune leaves it alone.
  if (url.host === "cdnjs.cloudflare.com" && url.pathname.startsWith("/ajax/libs/leaflet/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(SHELL_CACHE).then((c) => c.put(req.url, copy)); }
          return res;
        })
        .catch(async () => (await caches.match(req.url, { ignoreVary: true })) || Response.error())
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  // The offline state files (dist/states/, ~10 MB per large state) are written into IndexedDB by
  // lib/offline.js. Caching them here as well would store every downloaded state twice.
  if (url.pathname.includes("/states/")) return;
  // The owner's Review desk (review.html + its own review-assets/ build) is network-only. Its HTML
  // names different bundles than the app's, so reading it below would look like a new deploy and
  // prune the app's offline shell every time the owner opened it.
  if (url.pathname.endsWith("/review.html") || url.pathname.includes("/review-assets/")) return;

  event.respondWith(
    fetch(req)
      .then(async (res) => {
        // A DEPLOY REMOVED THIS FILE, AND WE STILL HOLD IT (owner note 2026-12-25; app_errors: 8 "reading 'default'"
        // crashes in 90 days, every one a tab left open across a deploy). Pages serves only the newest build's
        // hashed files, so a tab opened before a deploy gets a 404 for the first lazy screen it opens. That tab's
        // own build was precached above, and a hashed name can only ever be those exact bytes: serve the copy, and
        // the screen opens with no reload and nothing lost. The copy is gone once any page load has seen the new
        // build (pruneIfNewDeploy); then the 404 stands and main.jsx's reload answers it as before.
        if (res && res.status === 404 && url.pathname.includes("/assets/")) {
          const held = await caches.match(req, { ignoreVary: true });
          if (held) return held;
        }
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(req, copy));
          if (req.mode === "navigate") {
            // waitUntil, not await: the page must not wait on cache maintenance.
            //
            // Refill after a prune. A new deploy deletes every /assets/ entry including the
            // lazy chunks, and only what the client happens to visit would come back — so
            // without this the offline set decays on every deploy and the trailhead case
            // silently regresses. Runs only when pruneIfNewDeploy actually pruned (once per
            // deploy per client), and the client is provably online here.
            event.waitUntil(
              res.clone().text()
                .then(async (html) => {
                  if (await pruneIfNewDeploy(html)) await precacheShellAssets(html, await caches.open(SHELL_CACHE));
                })
                .catch(() => {})
            );
          }
        }
        return res;
      })
      .catch(async () => {
        // ignoreVary is load-bearing. Both hosts send a Vary header on assets (`Origin`
        // locally, `Accept-Encoding` on Pages), and cache matching honours it: an entry
        // stored under a request whose headers differ from the browser's will NOT match,
        // so a perfectly good cached asset reads as absent and this returns Response.error().
        //
        // That is exactly how the precache above failed before this line: cache.add() stores
        // a no-cors request that sends no Origin, while Vite emits <script type="module"
        // crossorigin>, whose request is cors mode and does send one. Everything was cached
        // and the app still would not boot offline.
        //
        // Safe here because every URL this cache holds is either a content-hashed asset or
        // the app shell — one variant each, so there is no wrong variant to serve.
        const cached = await caches.match(req, { ignoreVary: true });
        if (cached) return cached;
        if (req.mode === "navigate") {
          const fallback = await caches.match(self.registration.scope, { ignoreVary: true });
          if (fallback) return fallback;
        }
        return Response.error();
      })
  );
});

// ── PHONE NOTIFICATIONS (0562, owner 2026-12-02) ─────────────────────────────────────────────────────────────────
// The database queues a push and supabase/functions/send-push delivers it, encrypted, as { title, body, url, tag }.
// `url` is a query string the app understands (?push=dm&id=…, ?push=crewchat&id=…, ?push=crew&id=…, ?push=requests,
// ?route=…). `tag` makes a newer push about the same chat or crew REPLACE the older one instead of stacking.
//
// NOT OVER THE SAME CHAT (owner 2026-12-09, narrowing decision 7): a push is hidden only when a visible window of the app
// is showing the very chat it is about (?push=dm / ?push=crewchat with that id); the app answers that over a
// MessageChannel (ClimbMatch.jsx, cm-push-showing). Anything else, the app open or not, is shown. Safari/WebKit (every
// iPhone) revokes the subscription of a site whose pushes show nothing, so there it is always shown.
//
// SHOWN IS REPORTED BACK: a crew chat buzzes once until it is read, and only a push that was SHOWN counts as that
// once (0600). So after showing, this posts { kind: "shown", id, ack } to send-push; the ack is a random token only
// this device received, inside the encrypted payload. Best-effort: a lost report means the next message buzzes too.
const isWebKit = (() => {
  const ua = (self.navigator && self.navigator.userAgent) || "";
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Android/.test(ua);
})();

self.addEventListener("push", (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch (_e) { m = {}; }
  const title = typeof m.title === "string" && m.title ? m.title : "ClimbMatch";
  const opts = {
    body: typeof m.body === "string" ? m.body : "",
    tag: typeof m.tag === "string" && m.tag ? m.tag : undefined,
    renotify: !!m.tag,
    icon: new URL("icon-192.png", self.registration.scope).href,
    badge: new URL("icon-192.png", self.registration.scope).href,
    data: { url: typeof m.url === "string" ? m.url : "", at: Date.now() },
  };
  event.waitUntil((async () => {
    // An open app asks for its notification list again now, so the row is there when the climber looks (2026-12-24).
    try { (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).forEach((w) => { if (w.url.startsWith(self.registration.scope)) w.postMessage({ type: "cm-push-arrived" }); }); } catch (_e) { /* the push itself still shows */ }
    if (!isWebKit && /^\?push=(dm|crewchat)&/.test(opts.data.url)) {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Only a window of THIS app counts: barbs2989.github.io serves other projects too (review 2026-12-09).
      const ours = wins.filter((w) => w.visibilityState === "visible" && w.url.startsWith(self.registration.scope));
      const answers = await Promise.all(ours.map((w) => askShowing(w, opts.data.url)));
      if (answers.some(Boolean)) return;
    }
    // ONE BUZZ A MINUTE PER CHAT (review 2026-12-09): a phone back in signal can be handed a backlog of pushes about one
    // chat at once. Each replaces the last on screen (same tag); only the first in a minute buzzes, the rest update quietly.
    // `at` is when that notification last BUZZED, carried over by a quiet update, so a steady stream still buzzes once a
    // minute. The look-then-show runs ONE AT A TIME per tag: Chrome starts the next push before the last one's
    // showNotification settles, and four handlers that all looked first all buzzed (probe-sw-push-local, 2026-12-09).
    // (Safari ignores renotify, so on an iPhone every push alerts.)
    await oneAtATime(opts.tag || "", async () => {
      if (opts.tag) {
        const prev = await self.registration.getNotifications({ tag: opts.tag });
        // A time in the future (the clock moved back) is not "recent": it would keep the chat quiet indefinitely.
        const recent = prev.map((n) => n.data && n.data.at).find((t) => typeof t === "number" && Date.now() - t >= 0 && Date.now() - t < 60000);
        if (recent) { opts.renotify = false; opts.data.at = recent; }
      }
      await self.registration.showNotification(title, opts);
    });
    if (m.ack && typeof m.ack.u === "string" && /^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/send-push$/.test(m.ack.u)) {
      // text/plain and no-cors: a simple request, so no preflight the function would have to answer.
      try { await fetch(m.ack.u, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ kind: "shown", id: m.ack.id, ack: m.ack.t }) }); }
      catch (_e) { /* offline: the next message in that chat buzzes too */ }
    }
  })());
});

// Runs fn after every earlier call with the same key has finished (a per-tag queue), and never rejects the queue.
const queues = new Map();
function oneAtATime(key, fn) {
  const next = (queues.get(key) || Promise.resolve()).then(fn, fn);
  const tail = next.catch(() => {});
  queues.set(key, tail);
  tail.then(() => { if (queues.get(key) === tail) queues.delete(key); });
  return next;
}

// Is this window showing the chat the push is about? An app too old to answer, or too slow, counts as no.
function askShowing(win, search) {
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(false), 500);
    ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data === true); };
    try { win.postMessage({ type: "cm-push-showing", search }, [ch.port2]); } catch (_e) { clearTimeout(t); resolve(false); }
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const q = (event.notification.data && event.notification.data.url) || "";
  // Only a query string of our own is followed: never an address the payload names.
  const target = new URL(self.registration.scope);
  if (/^\?[A-Za-z0-9=&_.%-]*$/.test(q)) target.search = q;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // The APP's window: a page under the scope that is not another file (review.html, the owner's Review desk, is
    // under it too, and told to open a chat it would do nothing; review 2026-12-10).
    const isApp = (w) => w.url.startsWith(self.registration.scope) && !/\.html?($|[?#])/.test(new URL(w.url).pathname.slice(new URL(self.registration.scope).pathname.length));
    const win = wins.find(isApp);
    if (win) {
      // An app already open is told where to go, rather than reloaded (a reload would lose a half-written message).
      win.postMessage({ type: "cm-push-open", search: target.search });
      return win.focus();
    }
    return self.clients.openWindow(target.href);
  })());
});
