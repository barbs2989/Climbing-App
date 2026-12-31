# App shell and layout — the column, the primary nav, phone vs desktop (the website)

The frame every screen sits in: the app column (the root `<div>` returned by `App` in `ClimbMatch.jsx`),
the primary nav (`NAV`), and the boot placeholder in `index.html` that paints the same frame while the
bundle loads. At 1024px and wider the frame is **the website**: laid out the way a real website is, with
room for side-panel ads later. The phone app keeps its own look.

## 1. What it does today
- **Phone (under 1024px wide):** one 520px column, centred, with the bottom tab bar (Home · Climbs ·
  Crews · Logbook · Ranks · Profile; Partners became the Crews tab's *Find* view on 2026-12-02, and Crews stays lit on either view). The bar **floats** (owner's note, 2026-11-26): a rounded
  island (24px radius) inset `clamp(4px,2vw,8px)` from the screen's sides and 8px above the home indicator,
  with an **opaque** `C.surface` fill (no see-through blur) and a soft drop shadow. The selected tab is marked only by
  its pill. It **hides while you scroll down** and comes back on any scroll up, at the top and at the end of
  the page, on a tab change, and when keyboard focus (`:focus-visible`) reaches it (`useHideOnScroll`,
  `lib/hideOnScroll.js`); it never hides over the policy notice, and under reduced motion it moves without
  sliding. The outer `[data-cm-tabbar]` box stays sticky and keeps its layout slot; only its paint
  translates, so the last row of a page is never out of reach. Inside an open chat thread the bar
  steps aside for the composer. `scripts/oneoff/probe-tab-bar-hide.mjs` drives it at 390px and 320px.
  - **Popups fill the screen** (owner 2026-10-23): every popup that used to slide up as a bottom sheet
    (a form, a list, a share screen, a photo — 27 of them) opens full screen, clear of the notch and the
    home bar, with its ✕ at the top. One rule in `index.html` does it, matched on the sheets' serialised
    inline style (`align-items: flex-end` on a `role="dialog"` backdrop), so no sheet was edited and a
    new one is covered too. A short **action menu** — a group post's ⋯ and a comment's ⋯ — stays a
    bottom sheet, as iOS and Material draw one; it opts out with `data-sheet="menu"`.
  - **...and so does every card popup** (owner 2026-10-24: "like an actual page on itself"): the ~20
    popups that were a rounded card centred or pinned near the top over a dimmed page (Settings,
    Feedback, Rate app, Privacy, About us, Data request, Form a crew, Year in review, a climber's profile,
    Report climber, the résumé, Your contributions, Friends, Notifications, Share profile, both Log a
    climb forms, Add a climb, Contribute info, a trip report, a shared list, the topo) open as a
    full-height page in the 520px column, scrolling inside themselves, from a second rule beside the
    first one (`align-items: center` / `flex-start` on a `role="dialog"` backdrop). Two kinds opt out
    with `data-sheet`: the delete-account confirm (`"alert"` — Material keeps a small centred dialog
    for an urgent yes/no) and the photo viewers (`"viewer"`, already a black full-screen lightbox).
    The page behind is locked by `useDialogA11y` in `lib/dialogA11y.js`, as for every dialog.
    `check:overlay-fullscreen` walks every popup at 390x844 and proves both halves: 21 sample points
    each land on the popup's own opaque page (none on the app or a dimmed backdrop), and 2,000px of
    wheel inside it leaves the app behind where it was (2026-10-29: 66 of 68 pass, the ⋯ menu and the
    delete-account confirm opt out).
  - **A popup's ✕ and ← Back stay on screen** (owner 2026-10-24: "need to be sticky when a popup page
    comes up"): the header row holding a popup's Close…/Back… button is pinned to the top of the pane
    that scrolls, and the content scrolls under it — Material's full-screen dialog and iOS's sheet both
    keep the close in a top bar like this. One function does it for every open popup, `pinDismiss` in
    `lib/dialogA11y.js` (run by `pinLayers` on each change while a popup is open), so no popup was
    edited and a new one is covered too. It pins only a ROW (at most 120px tall) at the TOP of its pane,
    so a Back at the foot of a step stays where it is. Two needed hand fixes: the trip report's ✕ and
    share float over the cover photo in a zero-height sticky bar, and the sign-in sheet is portalled to
    `<body>` (it rendered inside `#appscroll`, under the app header, which hid its ✕). Hidden file
    inputs (`.cm-file-input`) are `position:fixed`, so they no longer stretch a popup's backdrop into a
    second scroller that carried Log a climb off the screen. `check:pinned-dismiss` walks every popup.
  - **Closing a popup returns to the page you were on** (owner 2026-12-23). `usePageTrail` in `lib/pageTrail.js`
    watches App's popup flags: when one closes in the same render as another opens, the first is remembered and
    reopens when the second is closed. It covers the pages listed in its call in `ClimbMatch.jsx` (group, members,
    event, calendar, friends, past crews, shared list, contributions, manage areas, listed areas, conditions, about,
    vouches given, notifications on a phone, profile, résumé, mutual friends, trip report); forms and pickers are
    never reopened. Going anywhere else (a tab, a climb, a chat, a crew, another account) forgets it, a climber you
    just blocked is not reopened, nor a trip report whose log you just edited. `openRoute` and `openDm` keep a
    snapshot, so a climb's or a chat's ← Back brings back the popup it was opened from. Sheets that draw over their
    page (a vouch, a content report, an appeal, editing your topo line, a profile over a group or event) leave it
    open, which also keeps its scroll; a page that has to reopen opens at its top. Not covered: an area page opened
    from an event's place, and lists held in a component's own state (a photo viewer's *Open climb*).
  - **Only Home keeps the four icons; off Home the phone's bar is Back, a centred title and the Menu** (owner
    2026-12-25: "Let's only leave all of the top right icon buttons on the Home Screen ... I don't like how it changes
    when you are on route pages ... have the name of the route and its area centered ... make the menu icon bigger").
    This REVERSES the 2026-12-16 choice below to keep all five on route pages. `_slim` in `ClimbMatch.jsx`
    (`!wide&&tab!=="today"`): Saved, Notifications, Calendar and Messages are not drawn; the Back arrow sits in a 44px
    slot at the left (drawn even with no Back) and the Menu, 44px with a 32px icon and no box, at the right, so the
    title between them is centred on the screen. On a route or area page the title is the name with its area under it
    (`_rtHead`, fitted as before); every other screen keeps its own name with the knot, reading from the left beside Back (`_pgHead`), and a screen with no name shows the small ClimbMatch mark, centred. The bar is 52px on all of
    them, so it no longer changes shape between screens. The Menu button counts new notifications plus unread
    messages there (`_menuBtn(n)`; its name becomes "Menu, 3 new"), and on a phone the Menu's first group,
    *Inbox & plans*, holds Notifications, Messages, Calendar and Objectives with the counts their icons carry on Home,
    opened by the same handlers (`openAllNotifs`, `_openMsgs`, `_openCal`, `_openSaved`). The website's header is
    unchanged. **The Menu icon is the same on Home since 2026-12-26** (owner: "We can make the menu icon bigger on app
    view"): 32px, no box, a 44px target, beside Home's four 36px squares; its negative margin keeps that row's height. Probe, no database: `node scripts/oneoff/probe-slim-top-bar.mjs`.
  - **On a route page the phone's top bar names the climb** (owner 2026-12-16: "add the name of the climb and
    specific last area tree name ... at the top of every tab on the route as you scroll down ... squeeze the top
    right buttons further right"). `_rtHead` in `ClimbMatch.jsx` (phone, `tab==="routes"`, a `selRoute`): beside
    Back and 10px clear of it, the climb's name (16px; a long one shrinks in half-pixel steps to 14px, then WRAPS to a second line at 14px, or 13px if two lines need it, and only past two lines ends in "…"; owner 2026-12-16: "sometimes it's too small ... more spacing between the back button". Refit on any width change of the name block (ResizeObserver, width only). The area line under it 11px; tapping it calls `scrollAppTop`), and under it the LAST area in the
    tree, resolved as RouteDetail does (`MOUNTAINS` by `mountainId`, else the row's `_dbArea`); no grade (owner).
    Tapping the area calls `openAreaById`. The name and the area line each reach into the bar's 7px padding, so each is a
    24px target the other does not cover (the area line was a 12px one; mobile audit 2026-12-24). The bar is sticky, so it shows on every tab. On that screen only, the five
    icons (Saved, Notifications, Calendar, Messages, Menu) lose their boxes and close up to 32px with no gap; the
    owner chose to keep all five rather than move Calendar and Messages into the Menu. **An area page gets the same bar** (owner, same day): the area's own name, and under it the area
    above it, from `dbAreaCtx` (DbAreaBrowser's `onAreaContext` now also reports `parentId`, `parentName` and `page`,
    true only while its area list is the screen showing). The area line ends in "…" if it
    runs out.
  - **Every other screen's name is in that bar too, with the orange knot** (owner 2026-12-25: "settings page has the text on
    the top left with the orange dot. Can we add that to every page possible? Put it right of the back button if there is
    a back button. Don't have it on route pages or area pages though since there is already text there"). `_pgHead` in
    `ClimbMatch.jsx`: the name the open screen states, 22px bold with a 12px knot, `knotHead(C.brand,12)` (16px until
    2026-12-26; owner: "make the top left text bigger ... next to the orange dot"; a long name on a small phone steps
    down, never under 16px), right of Back (12px clear) or at
    the far left without one; it ends in "…" if a small phone runs out of room, and the icon squares close up to a 4px gap
    beside it. The name comes from the screen, not from a table in App: `findPageTitle` in `lib/pageBack.js` (the same
    observer that finds Back) reads the first `h1[data-cm-quiet-title]` in `#appscroll`, the visually hidden title a
    `quiet` `ScreenHero` already prints, or a shorter `data-cm-bar-title` (`ScreenHero`'s `bar` prop: "Find" for "Find a
    crew or a partner", "Ranks", "Route finder", the Groups views). A screen with no such heading puts
    `data-cm-bar-title` on an element of its own (`MeTab`: "Profile"). The bar's copy is `aria-hidden`; the screen's
    heading is what a screen reader hears. Not drawn on a route page or an area page (their bar names the place), on
    Home (the wordmark), or over a chat (its header is the climber or the crew). On the website the same `<h1>` is the
    screen's heading and wears an 11px knot (`wideCss`). **Popups and full-screen pages** put the knot on their own
    title (`...knotHead(C.brand)`, or `knotMark` where the title has its own padding), right of their Back when they have
    one. Left without it: a photo or topo viewer, a menu of actions, the Menu (its header is the wordmark), a climber's
    profile, the fire map (its fire icon is the mark), a trip report (the climb's name over its photo) and the centred
    titles (delete account, password reset, onboarding's step label). `check:page-title-dot` holds this.
  - **The phone's top bar: an icon-only ☰ and ONE Back beside it** (owner 2026-11-18: "remove the text, menu from
    the menu box ... persist the back button on the top left so it's always visible even as you scroll ... If there's
    already a back button on the screen, just have 1 ... app view only"). The Menu is a 44px ☰ (its name is still "Menu"). When the screen in the main column (a climb, an area, a chat, a crew's
    safety page) has its own ← Back at its top, `usePageBack` in `lib/pageBack.js` finds it (`findPageBacks` in
    `lib/dialogA11y.js`: a BACK, never a ✕, within the top of `#appscroll`), marks it `data-cm-page-back` so a rule in
    App's `<style>` hides it, and the sticky bar draws a `POP_BACK` pill (44px tall, "← Back"; the arrow alone under
    360px) that taps that same control — so every screen keeps its own handler and none was rewired. Its accessible
    name is the screen's ("Back to All areas"). The phone's hardware Back (`findBackControl`) taps the hidden control
    too. Popups are untouched: they cover the bar and pin their own ✕ / Back. Home has no back, so its bar is unchanged.
    **Two stacked** (a crew safety page with its questionnaire open: *Back to crews*, then the questionnaire's *Back*): both
    are hidden and the bar taps the innermost, so it closes the questionnaire first. A step Back that can sit below the top
    of the column is marked `data-cm-step-back` (`STEP_BACK_ATTR`, on `SafetyTab`'s) and taken over wherever it is; a
    wizard's Back beside Next at the foot of a step (`Questionnaire`) is not marked and stays on the page.
  - **The website's Back is in the tab strip, left of Home** (owner 2026-12-24: "back button needs a better placement on
    desktop and app, i don't want it in the route header as it moves the text too low"): `usePageBack` now runs at every
    width, so the page's own Back is hidden on the website too and the fixed strip draws the one arrow (`wideStripBack`
    in `lib/wideLayout.js`, `data-cm-strip-back`). It stays in reach as the page scrolls, and steps out while a popup page,
    which has its own Back, is open. A website page (Help, Edit profile, Calendar) keeps its own Back.
    `check:back-button` holds this.
  - **Back at the far left as an arrow alone, the ☰ at the far right, smaller squares** (owner 2026-11-25: "make back
    button top left and remove the back text, just have an arrow. This is for phone only. Menu on top right? Make those
    buttons boxes smaller at the very very top smaller too"). The phone bar reads ← · · · ★ bell calendar messages ☰: the
    pinned Back is a 36px `POP_BACK` circle holding only "←" (no "Back" word at any width; its accessible name is still
    the screen's), in the corner where iOS and Android put Back; the Menu (`_menuBtn` in `ClimbMatch.jsx`, one element the
    website draws first and the phone draws last) is the last square on the right. All five squares are 36px (were 44),
    9px corners, icons 17px and the ☰ 20px, the same size as a popup's ✕; `lib/tapSlop.js` gives a near touch the 44px
    box. The website's header is unchanged (its ☰ stays at the far left, its squares 44px).
- **Desktop (1024px and wider) — the website shell:**
  - A full-width fixed **header** of two rows (112px). First the **top bar** (64px): a bare ☰ at the far left (no box, no "Menu" label on
    desktop — owner 2026-11-04; its accessible name is still "Menu"), the logo (the app mark beside a
    26px ClimbMatch wordmark, → Home), a
    search **split into two boxes, Areas then Routes** (owner 2026-11-18: `WideSearch only="places"` and `only="routes"`, sharing the band one box held, each with its own recent words; the Areas box keeps `/` and *Near me*, the Routes box the typed-filter row that opens the Route finder — words that are ONLY a filter ("WI4", "5.10a") skip the name search, which timed out on them; with no rows to hold, a running search says *Searching…*, never "No … match" for words not yet looked up; the area search also lists names that CONTAIN every word after the exact names, so "yosemite" finds Yosemite National Park — `findPlaces` in `lib/db.js`) — before that one box for every climb and place, **centred in the window** (owner 2026-11-04; `WideSearch` sits on
    the 50vw midline out of the row's flow, 220–680px wide so it never reaches either end; `/` jumps to
    it; arrow keys and Enter pick a hit; **its list opens at 8 places and 10 climbs and grows in place** (owner 2026-11-13, "when i click mt only 6 show up"): *Show all N places* lists every place the search matched, *Show more climbs* adds 30 at a time up to 200, the same ranked search only longer, reset when the words change; the phone Climbs tab no longer draws it — it searches only what is downloaded, `DownloadedSearch`), and at the right Saved · Alerts · Calendar · Messages and your
    avatar. **The avatar opens a small account menu** (owner 2026-11-11, "add it, keep ☰"; `AvatarMenu` in
    `lib/DesktopShell.jsx`): your name, then Your profile · Settings · Help & FAQ · Send feedback, and Sign out
    when signed in. It is a WAI-ARIA menu button (↑ ↓ Home End, Esc returns focus to the avatar, a click
    outside closes it). A guest's avatar still opens Sign in. The ☰ Menu is unchanged. **Typed search** (competitor review item 12, built 2026-11-05): when the words
    carry a grade or a discipline ("5.9 trad near Leavenworth", "WI4", "V4 in Squamish" —
    `parseTypedSearch` in `lib/typedSearch.js`, grades read by the one parser in `lib/grade.js`), the
    first row offers the Route finder with those filters, scoped to the place typed (top place hit),
    else the home state, else the state with the most climbs; the row names the scope. Picking it
    goes through App's finder opener (`openFinderAt`), which sets `finderJump` for `DbAreaBrowser`. Each climb hit carries its discipline's glyph (`DiscIcon`) with the grade in that
    discipline's colour, so a boulder, a trad route and an ice route read apart before the name does; the
    EMPTY box, focused, offers *Near me* (the Climbs map at your position, `nearJump` → `jumpToNearReq`)
    and the last five things typed (*Recent*, on this device only — `localStorage` `cm_recent_search`,
    never the database; a tap refills the box). The same component mounts INLINE under the phone Climbs
    tab's title (owner 2026-11-04, from the competitor review: KAYA, Gaia, Komoot and Mountain Project
    lead with search); there its hits run down the page.
  - **Drawn ~10% larger** (owner 2026-11-04, `ZOOM` = 1.1 in `lib/wideLayout.js`): the page column
    (`#appscroll`), the pages that open in it, the rail's cards, centred windows and
    both Messages panes are CSS-`zoom`ed, so the phone's 13px type reads as ~14.3px beside Mountain
    Project's 14 and Strava's 15. A fixed element zooms itself, so its own top/left/width are written
    divided by `ZOOM`; a Leaflet map is zoomed back to exactly 1 (its drag and click maths are unchanged —
    measured), but only one that sits inside a zoomed box: the fire map's full-window dialog is portalled
    to the body and stays at 1. A bar pinned by JS (`lib/usePinnedBar.js`, the Climbs search) divides the
    window pixels it measures by its wrapper's own zoom, and so do the topo viewers' drag and wheel zoom
    and the hour picker's centring (`boxZoom()` in `lib/wideLayout.js`). The header is not zoomed.
  - **Every tab shows its title** (owner 2026-11-04): the `quiet` `ScreenHero` title, hidden on a phone,
    is drawn as a 24px heading (`h1[data-cm-quiet-title]` in `wideCss`).
  - The **nav strip** (48px), the header's second row (owner 2026-11-11: "move home, climbs, partners,
    crews, groups, logbook and ranks above the screen and sticky below what is already at the top like a
    real website would"; `wideNavStrip`): Home · Climbs · Crews · Groups · Logbook · Ranks in a
    row, each an icon and its label, centred between the page column's two edge lines (owner 2026-12-24; they
    started at its left edge before), with the Back arrow just left of Home. The active tab is underlined
    in blue. It carries **no count badges** (owner 2026-11-11: they overlapped the labels): crew chat unread
    shows on the Messages icon, unfinished climbs inside Logbook. It keeps the name *Primary*. It replaced the
    fixed left sidebar, which held the tabs, then *Your crews* and *Your groups* (they moved to the rail, and left it 2026-11-18).
    Profile is the avatar, not a tab. No site links: those are the footer's.
  - The **page column**, and at **1280px and wider** a 300px **right rail** (`WideRail`): two open sections, each a small label, its rows and a thin rule under it, not boxes (owner, 2026-12-25, approved from a mockup: the filled boxes sat beside pages whose lists are open rows). *Coming up*
    (agreed crew days); *Alerts*, which starts **open on the newest three** (owner 2026-11-04; it started
    collapsed from 2026-10-23, and a bare *ALERTS ›* header on every page read as empty) under its header
    (*Alerts · N new*; an amber dot when something waits on you, blue when only notifications are unread), with
    *See all alerts · N more ›*; the header still folds it. It is the **same list as
    Home's Alerts button** (`lib/alertsList.js`, called once in `App` as `_alerts` for both): what waits on you first (requests,
    invites, unread chats, a day or a climb to confirm, amber; *Confirm a day* asks only while one of the
    crew's proposed days is still ahead, `crewsNeedingMyDay`), then unread notifications not already one
    of those, and the SAME count. No row has a dot beside it (owner 2026-11-25); only the header keeps its dot. Every row is the SAME 55px card in the same `SwipeRow` (owner 2026-11-18):
    a row that waits on you archives (swipe right, or the website's hover Archive) or clears (swipe left / Clear)
    like a notification; its id (`dmu_`, `cun_`, `cday_`… on each `_alerts.waiting` item) carries what would
    make it new again, so a new message or newly proposed days bring it back. Only a log-tag row (*Were you
    there?*) keeps its own taller card, for its two answer buttons. The count holds unread notifications
    back until the account's read-state (`notifStateQ`) has answered, so it no longer reads *1 new* and
    then drops to none. A guest is told to sign in. **Your crews and Your groups are not in the rail** (owner 2026-11-18:
    "remove your crews and your groups from right panel"; they were rail cards from 2026-11-11): the Crews
    tab and the Groups screen hold them. **Direct
    messages are not in the rail** (owner 2026-11-11): the top bar's Messages drop-down holds them and counts
    them. The rail's last slot is an ad (`ad`, off everywhere but route pages for now).
  - Between 1024 and 1279px there is no rail; the column is centred alone. Crews and groups are reached
    from their tabs and the ☰ Menu.
  - **The column and the rail are centred as one block** (owner 2026-11-11, "center as one block"; from
    2026-11-04 to 2026-11-11 a Facebook-style layout pinned a left sidebar and the rail to the window's
    edges and centred only the column): the block (700px column, 24px gap, 300px rail) is centred between
    12px on the left and 28px on the right (a Windows scrollbar), `wideGeom`: 1024 → column 150–850;
    1100 → 192–892; 1280 → 120–820, rail 844–1144; 1440 → 200–900, rail 924; 1920 → 440–1140, rail 1164.
    The ☰ and the avatar still hold the window's corners. The margins either side of the block are the
    left ad's place (`SideAd`, 1440px and up).
  - **Help & FAQ is a page on the website** (competitor review batch B, item 19, owner 2026-11-04): the footer's *Help & FAQ* link (and the Menu's *How ClimbMatch works* on a phone) opens the same `Help` (`lib/Help.jsx`) — the tour, the FAQ, and a CONTACT line — drawn in the column with ← Back (`page` prop, `_vHelp` in `_pageView`) at 1024px+ and as the dialog on a phone. The contact address is `CONTACT_EMAIL` in `lib/contact.js`, a placeholder on the reserved `.example` domain until the owner replaces it ("put a placeholder email for now i will do that later").
  - **The column has edges** (owner 2026-11-05, "a border around all the middle … audit how Strava does
    it"): a 1px `C.border` line down each side of the page column, from the top bar's border to the
    footer's, square, no shadow (`wideColumn`'s `boxShadow`, `COL_EDGES`, and the same rule in the boot
    placeholder). It is the frame X's feed and Strava's *activity* page draw; Strava's dashboard,
    Mountain Project, AllTrails and The Topo frame nothing and let cards carry the edges, and theCrag
    frames sidebar + content + rail as one sheet, which the edge-pinned layout above has no block for.
    A full-screen page placed in the column draws no edge of its own (it used to draw the same two
    lines; inside its 1.1 zoom a second stroke could land a device pixel beside the column's), the
    column's lines lie just outside it. The boot placeholder's copy of the column style in `index.html`
    is a hand copy with no guard (`check:boot` compares nav labels only): change `COL_W`, `GAP`,
    `EDGE_R` or `COL_EDGES` and change that `@media` block in step.
  - A site **footer** under every page, Strava-style (owner 2026-11-04: "look how strava does it …
    more branding"), **spanning the whole window** (owner 2026-11-05): a band the width of the window's
    client area (measured, not 100vw, so the Windows scrollbar never pushes it off the edge) that pulls
    itself out of the page column by `--cm-col-left` and paints above the fixed sidebar and rail at the
    page's end; its content is centred and capped at 1320px. In it: the mark, wordmark and one line on what the app is for, three link
    columns (Explore: the tabs; ClimbMatch: Help & FAQ, About us, Feedback, Rate the app, Settings;
    Legal: Terms, Privacy, Guidelines, Accessibility), then a thin © row with Back to top. It is the ONLY home of About,
    Help, Feedback, Privacy and Terms on desktop. The **directory of every state with climbs** heads it on
    the Climbs tab's route and area pages only (owner 2026-11-04, `showStates`); not the tab's own
    root, where the state picker above already lists every state under the country buttons. An **Install
    ClimbMatch** link ends the ClimbMatch column while the browser has offered an install
    (`beforeinstallprompt`, kept by `useInstallPrompt` in `lib/installPrompt.js`); Chrome and Edge offer
    one on the built site, Safari and Firefox never do, and an installed app is not offered again, so the
    link shows only when a click can really install (competitor review batch A, item 10).
  - **☰ Menu** fills the whole window, as on a phone, with its content centred in a 720px column.
  - **Full-screen views are pages.** Every view that covers the phone screen (Calendar, Messages, Edit
    profile, a group, an event, Settings' sub-pages, Best day, Manage areas, Terms…) is drawn in the
    page column under the top bar, so the top bar, sidebar and rail stay usable (Help and the Calendar are drawn in the page's flow, so the window scrolls them; the others are fixed boxes that scroll inside themselves); the sidebar, the
    wordmark, the search, ★, the avatar, Calendar and Messages leave an open page first
    (`_closePages`); the Menu opens above an open page. Settings itself stays a small window, and hides while one of its pages is open.
  - **Route pages** (see route-page.md): breadcrumb, facts beside a photo, and at 1280px+ the route
    map takes the rail's place (`#cm-route-rail`) instead of the widgets.
  - **Messages are two panes**: the chat icon drops the inbox down under it (*Open messages* opens the
    page); on the page the inbox is a 380px left pane (`Inbox pane="side"`, `MSG_LIST_W`) and the conversation you
    pick opens to its right, the inbox staying open; *Choose a conversation* fills the right until then.
    The two panes span the whole block, side panel and rail included (`wideMessages` in
    `lib/wideLayout.js`; owner 2026-12-24, "you can't see what is what"): the panel, the rail, the footer and
    the strip's ← step out, and a full-screen page opened there (Archived chats) covers the
    conversation, not the list. The open chat's row is outlined in blue in the list, and a bubble is at most 560px
    wide. Rows carry no hover Archive / Delete column: it held ~156px beside every row and left a name one
    letter wide; each row's **⋯** does both. `scripts/oneoff/probe-desktop-messages.mjs` walks it signed in as
    an invented climber with chats (no database).
  - **The Climbs tab shows its regions as a grid** of cards with their climb counts (the countries
    as buttons when there are two or more) instead of two dropdowns; **Groups** lists its group
    cards three across, each under a cover band (App's `groupBand`: a colour chosen from the group's name, and its initial — groups have no cover photo), and the *Your groups* view's rows two per row (its banded tiles went with For you in the 2026-12-02 Groups redesign). Partner and crew cards are long, so they stay one per row.
  - **The Calendar is an agenda** (owner grilling, 2026-12-02): a read-only answer to "what am I doing, and
    when", from today on. `calendarAgenda()` in `lib/calendarAgenda.js` builds ONE list, read by the
    timeline, the month grid and the header badge: **settled crew days** (`agreedDate`, or a day the
    organiser locked; green card, *Day agreed* / *Locked in*, *Add to calendar*), **forming crews** you are
    on (proposed days still ahead; dashed card under the EARLIEST day, "or Tue, Dec 8…", *n/m confirmed*,
    *Pick a day* when it waits on you; opens the crew card), **objective target days** (plain row, opens
    the climb), **events you are going to** (*Add to calendar*) and, apart at the bottom, *Other events*.
    The list is one timeline under day headers, not sections. *+ Create an event* is gone (events are
    made on a group's Events tab); the note reads only "ClimbMatch doesn't send reminders." Before this
    the page took `upcomingClimbs`, which also carries a crew waiting on you to pick a day, and drew every
    row as *Ready*.
  - **On the website the Calendar scrolls with the window** (owner, 2026-12-24: "you can only scroll if you are in
    the middle of the page"): it is drawn in the page's own flow, as Help is, not as a fixed box that scrolls
    inside itself, so the wheel works over the side panels, the margins and the header too, and so do the
    window's scroll bar and the Page Down / End keys. Its title bar sticks under the site header. `useOwnPageScroll`
    (`lib/Calendar.jsx`) opens it at its top, and ← Back lands at the top of the page behind. The phone keeps
    the full-screen box.
  - **The month view** (`MonthGrid`), above the timeline on the website AND the phone, draws the same list:
    filled = firm (settled crew day, event you are going to), dashed = not settled (every proposed day of a
    forming crew, an event you are not going to), a dot = a target day. The website shows two titled entries
    a day; a phone cell shows up to three marks, and a day with marks is a button (`aria-pressed`) that
    filters the timeline to it, with *Show all*. This replaced the earlier "crew days and events only" rule.
  - **The header's calendar badge** counts FIRM plans in the next 3 days (`calendarBadgeCount`): a settled
    crew day or an event you are going to. A forming crew asks in Notifications instead.
  - **One agenda, four readers** (review fixes, 2026-12-09): the website rail's *Coming up* reads
    `railUpcoming(calAgenda)` too (settled crew days, and a forming crew only when it waits on you, *Can you
    make it?*), so it can no longer leave out a crew the organiser locked or date a waiting crew differently.
    A crew waiting on you is filed under the day that waits on you (`dayWaitingOnMe`), not its earliest
    proposal. A target day counts only while its climb is still in My Objectives (`objectiveIds`; skipped
    while objectives load or fail, so nothing vanishes). When the crews read fails (`crewsUnavailable`), the
    Calendar says *Couldn't load your crew days just now* instead of drawing an empty calendar. While crews, objectives or target days are still being READ (`loading`: `crewsLoading`, `objectivesLoading`, `myTargetDaysQ.isPending`), it says *Loading your calendar…* rather than *Nothing on the calendar yet* (and it waits for the crews to be COPIED in, `homeCrewState` as Home does, not only for the read; the loading and empty lines are one `role="status"` region, so a screen reader hears loading end); a failed target-days read gets its own banner (`targetsUnavailable`: *Couldn't load your target days just now*) (owner, 2026-12-09, after a slow database showed an empty calendar to a climber with a crew day and a target day).
    Second and third reviews (2026-12-09): only a day still AHEAD waits on you (`dayWaitingOnMe` itself skips
    passed days, so the Calendar, the rail, the CrewCard and `upcomingClimbs` agree): a crew whose
    agreed-by-everyone-else day has passed is not *Can you make it?*, and one with a later such day still is (the organiser's proposed day, `c.date`, when it is one of them; otherwise the EARLIEST such day ahead, whatever order the crew listed its days in); and with the crews read failed, a picked day no longer says
    *Nothing of yours on this day*.
  - **No "Plan the day" on an upcoming climb** (owner note, 2026-11-25: "Remove the plan the day from
    your events feature on app for upcoming climbs"): each climb card in the Calendar is the crew, its
    day, meet time and place and who is going, and opens the crew; the drive-time, daylight and
    gear-checklist dropdown under it is gone. The route page's Planner is where a day is planned.
  - **No emoji in the Calendar** (owner, 2026-10-23): its note carries the app's line `info` icon, and the empty state a line `calendar` icon
    (`lib/Calendar.jsx`). The meeting place keeps its `pin` line icon through `Lbl`.
  - **Crew chats in the rail** (1280px+): from 2026-11-04 to 2026-11-11 a *Chats* card (`RailChats`) held
    two folding sections, *Crews* and *Direct*. Since 2026-11-11 (owner) the crews' chats live in the *Your
    crews* card (last message, unread count) and direct chats only in the top bar's Messages drop-down.
  - **Three button looks, and green** (owner 2026-11-04, phone too): `lib/buttonStyles.js`' `BTN_PRIMARY`
    (the app's navy — the one main action), `BTN_SECONDARY` (bordered, plain text), `BTN_LINK` (no box), and
    `BTN_GO` (green, only Accept and Log). Applied to crew join requests, the partner card's Form crew / +
    Invite to crew, the Logbook list's actions and the profile's actions; the profile's four actions sit in
    ONE row on the website (Edit primary). The ✕ and ← Back stay popupChrome's, and are COMPACT (owner 2026-11-04, "way too large on phone and desktop"): `POP_CLOSE` a 36px circle, `POP_BACK` a 36px pill with 14px type, down from 48px — and since 2026-12-16 a 36px circle holding the arrow alone, its words in an `aria-label` (owner: "all of them to just be the arrow and no back text"; `check:popup-chrome` rule 7); `lib/tapSlop.js` still lands a near touch on them. Groups' header is `quiet` like the other tabs.
  - **Nothing stretches across the page** (owner 2026-10-22): the page column is 700px (720 → 640 on
    2026-10-22, → 700 with the zoom on 2026-11-04), and an
    action button sizes to its label instead of filling the column — `wideCss`' rule for a `width:100%`
    button (and a lone `flex:1` one) in the page column or a page-view. List rows (space-between,
    left-aligned, flex-start) still run edge to edge; dialogs keep full-width footer buttons; on the route
    page the action buttons sit in one row across the header.
  - The **bell** opens the full Notifications page (`openAllNotifs`), not a drop-down. The page sits in the
    centre column like every other page (owner 2026-12-26: "notifications on desktop is too wide ...
    doesn't it need to be centered like other pages?"); from 2026-12-16 it had spanned the left panel,
    column and rail (`data-cm-wide-page`, removed). The old drop-down: its
    drop-down sat over the right rail directly above the rail's own Notifications card (owner 2026-11-24:
    "right panel has 2 dropdowns, remove the upper one"). On a phone it still opens the sheet. Home's Alerts button shows
    at every width (#2734), so a desktop Home has it beside the rail's card; both read `_alerts` and agree.
  - **Popups that slide up from the bottom** on a phone open as **centred windows** (rounded, at most
    85% of the window tall).
  - **The site footer hides while a popup page is open** (owner 2026-12-17, Manage areas looked odd): popup pages (Manage areas, Listed areas, the Settings pages, Blocked climbers, Your conditions) are only the page column wide, but the footer is window-wide, so with the page behind scrolled to its end it showed in the strips beside and under the popup. `wideCss` now sets `footer{visibility:hidden}` while a popup page (`position:fixed; inset:0; max-width:520px`) is mounted; the scroll position behind is kept. Centred windows (Feedback, Add a climb…) sit over a dimmed page footer and all, which reads as a normal modal. Audited all 64 App overlays at 1280x900.
  - Controls brighten under the mouse; the browser tab names the page (*Coleman-Deming – ClimbMatch*).
  - **"Click", not "tap"** (owner 2026-11-04): the app's own sentences that say *tap…* go through `tx()`
    (`lib/tapWords.js`), which says *click* while the app is wide (App calls `__setTapWide(wide)` at the
    top of its render) and rewrites the three *Swipe…* hints. Climbers' own text never goes through it. A
    string built at module scope is read before App renders and stays phone wording, so a module-scope
    table (the Help tour's `HELP_FEATS`, Edit profile's setup cards, `AREA_EDIT_FIELDS` hints) is passed
    through `tx()` again where it renders.
  - **A mouse cannot swipe:** a `SwipeRow` whose content carries no other way to act — the inbox's
    conversation rows (`hover` prop) — shows its **Delete** as a button in a column beside the row while
    the row is pointed at or holds keyboard focus (`.cm-swipe` in `wideCss`); the column keeps its width
    while hidden, so nothing moves and nothing is covered (owner 2026-11-04: drawn over the row, "Clear"
    landed on a Past crew card's own buttons). Until pointed at they take no clicks either, and the hover
    reveal sits inside `@media (hover:hover)`, so a touch screen 1024px+ wide (an iPad held sideways)
    never hits a hidden Delete; it keeps the swipe. Rows that already act in-row get no column: a Past
    crew card has its own Archive and Clear buttons, a notification its ⋯ menu, a float plan its
    two-step Delete.
  - **Controls are website-height** (owner 2026-11-04, "are buttons and things too large on the desktop
    view?" — "do what you recommend"): a census at 1440px put the text at a median 13.8px rendered, level
    with Mountain Project and Strava, but the controls at a median 44–48px against their 35–43: the phone's
    44px touch minimum times the 1.1 zoom. The zoom stays and one `wideCss` block trims the controls,
    matched on the serialised inline style like the rules around it: the two floors index.html sets
    (every select 44px, every box-shaped button 40px) become 38 / 34, an inline `minHeight` of 44–46 or 48
    becomes 38 / 40 where the box rule does not reach (flex rows), a fixed 48px tile 40, and the unified
    `BTN` / `BTN_LG` paddings lose 2–3px. Buttons and selects only; popupChrome's ✕ / Back keep their 48px
    (told apart by their 24px radius). After: Home's median control 53 → 42px rendered, Crews 45 → 41,
    Logbook 44 → 39; the phone measures the same as before.
  - **Chip rows wrap** instead of scrolling sideways off the column (a `wideCss` rule for every
    `display:flex` + `overflow-x:auto` row in the page column or a page); a row holding photos (at any depth) and
    the hour picker keep scrolling.
  - **Maps:** the layer buttons stop short of the ⤢ Full screen button, and in a narrow map (the rail's)
    *Satellite* reads *Sat* (an `@container` rule in index.html), so none is hidden under it.
  - **The Climbs tab opens on the United States' regions** (`StatePicker`: an untouched country pick
    means the US), on desktop and — since the competitor review, owner 2026-11-04 — on a phone too, where
    it used to open on two empty selects; Canada is one tap away in the country select.

- **A tab open across a release (2026-12-25).** Pages serves only the newest build’s hashed files, so a tab opened before a release gets a 404 for the first lazy screen it opens. Three answers, in order: `public/sw.js` serves its precached copy of an `/assets/` file the host answers 404 for (the screen opens, nothing reloads; the copy lasts until a page load sees the new build); `main.jsx` reloads once on `vite:preloadError`; and `lib/SectionErrorBoundary.jsx` draws *This part of the app couldn’t be downloaded* with a *Reload* button (`reloadForUpdate` in `lib/chunkReload.js`: the page is fetched past the HTTP cache first) for any missing lazy file (`lazyFileMissing`), because `React.lazy` keeps a failed import and *Try Again* could never clear it. `check:chunk-reload` holds all three.
- **What the first open downloads (2026-12-24).** Three things left it: the tick lists' rosters (`lib/rosters.js`, asked for by `useRosters` once the first screen is up), the county rescue lines (`lib/sarByCounty.js`, which arrive inside the route page through `lib/sarTable.js`, never after it) and the offline store (`lib/offlineStore.js`, behind `lib/offline.js`). The app's main file went from 1,853 kB (567 kB compressed) to 1,735 kB (534 kB). `public/sw.js` keeps all of them on the phone, so they open with no signal.
- **Loading screen and the sign-in screen.** While the bundle downloads, `index.html` paints a branded splash (`#cm-splash`: the app mark, wordmark and a moving bar; still under reduced motion) over the boot shell; while App restores the session it draws the same splash (`BootSplash`, `lib/BootSplash.jsx`) instead of a blank page. As the app's first screen (the real gate, or `LOGIN_FIRST`), the sign-in screen (`lib/AuthModal.jsx`) fills the screen under a branded header (the mark, the wordmark and what the app is for) instead of drawing a modal over a black page; opened from inside the app it is still the modal.
- **Two named typefaces (2026-11-23).** `lib/fonts.js` exports `FONT_DISPLAY` (Barlow Condensed: a screen's title in `ScreenHero` and in the website layout's title rule in `lib/wideLayout.js`, and the route name in `RouteDetail.jsx`) and `FONT_MONO` (IBM Plex Mono: `Stamp` and the route stat strip's figures). Body text is the system font. The files are self-hosted in `public/fonts/` (six woff2 files, about 104 KB in all, of which a page that shows no extended-Latin name loads about 60 KB), declared as `@font-face` in `index.html` with `%BASE_URL%` paths, and precached by `public/sw.js` (`FONT_FILES`). A character a face lacks (an arrow, a tick, the degree sign) falls back to the system font per character. The display face is condensed, so it is used at 20px and above only.
- **The contour texture (2026-11-23).** `TOPO` (`lib/ScreenHero.jsx`) is a CSS background layer drawing `public/topo.svg` 830px wide (1.6x its natural 520px; owner, 2026-11-23, asked for it larger on the website and then in the app) from a box's top-right corner; `HERO_BG` and `HOME_GLOW` carry it, so every header that wears them has it, and the splash (`index.html`) and the sign-in screen (`lib/AuthModal.jsx`) draw the same file at the same size. It is decoration only (owner: "its just for visual") and states nothing about a place. Its orange index line is drawn at 16% (owner approved, 2026-12-16; it was 27%): text does sit over it in a header's right half, and at 27% a contour crossing small text on the glow's warmest spot left `C.textMuted`, `C.blue`, `C.brand` and `C.green` under 4.5:1; at 16% all pass AA. Regenerate with `scripts/oneoff/gen-topo.mjs`; `public/sw.js` precaches it.
- **Home's greeting on the website (2026-11-23).** In the wide layout the greeting block in `src/components/TodayTab.tsx` draws `HOME_GLOW` (`lib/ScreenHero.jsx`: the contour texture over the sign-in glow), because the wide top bar is a plain surface. On a phone the top banner carries it instead.
- **One type, corner and spacing scale on every page (2026-12-25, owner note: "every page uses the exact same color palette, font sizes, button styles, and card spacing").** An audit of every inline style found the palette already shared (the screens draw from `C`; the raw colours left are map pins, topo lines, photo viewers and the sign-in screen's own copy of the palette) but 36 text sizes, chips at five corner radii, cards at 12, 14 and 16, pop-ups at 14, 16 and 18, and margins that had never been put on the spacing scale. One parser-driven pass fixed that, and `check:design-scales` holds it:
  - **Text** is 10 (a badge or chart label), 11, 12, 13, 14, 16 (a field, a row's title) or 18 (a heading): `TYPE` in `lib/scale.js`. Each size moved to the nearest step and a tie went UP, so 10.5, 11.5, 12.5 and 13.5 became 11, 12, 13 and 14, 15 became 16 and 17 became 18; 14.5 became 14. About 2,130 sizes in 304 files. Display type of 19px and up (screen titles, big numbers, the wordmark, star and plus glyphs) keeps its own sizes, as do chart labels under 10px, whose columns are a fixed width.
  - **Corners.** A card is 12 (the shared `CARD` in `lib/cardStyles.js` was 16, so crew and partner cards were rounder than every other card), a pop-up, dialog or bottom sheet is 16 (they were 14, 16 and 18), a chip is a 20px pill (`CHIP`; chips were 14, 15, 16, 18, 20 and 22, and on a 40px-tall chip only the last two drew a true pill), a control is 8 and a stamp 4. A circle, a pill with its own height, the 24px nav island and the switch keep theirs.
  - **Spacing.** Margins joined paddings and gaps on 4, 8, 12, 16, 24: 5 went to 4, 6, 7 and 9 to 8, 10, 11 and 13 to 12, 14, 15 and 18 to 16 (about 2,380 values). A negative margin that cancels a padding moved with that padding; one that centres a box on a point or overlaps two avatars is an offset, not spacing, and kept its value (the guard never polices a negative margin). A text field's own padding was not shrunk.
  - **Buttons.** `BTN` is `8px 16px` (it was `9px 14px`, which the 40px button rule in `index.html` does not lift, so a `BTN` drew 34px tall beside 40px neighbours), `BTN_SM` and `CHIP` are `8px 12px`, and `BTN_LG` and `INPUT` state a 44px minimum height.
  - **Colour.** White text on a solid fill reads `C.onSolid` and dark text on amber `C.onBright` in 67 more places.
  New code picks from `lib/scale.js`. The guard's limits and its counted exceptions are in [docs/guards/static-code.md](../guards/static-code.md).
  A band that runs the width of the screen pulls itself out by the PAGE's padding, so the two numbers move
  together: the scale took the page padding from 14 to 16 and left two bands 2px short of the edges (the
  Open crews band on Crews › Find, `bleed` in `lib/PartnerSearch.jsx`, and the area page's header band in
  `lib/ScreenHero.jsx`). Both are 16 now. A phone walk at 390, 360 and 320px before and after the scale found
  nothing else it caused: no new cut text, and 32 fewer too-small tap targets.
- **Radius and spacing scales (2026-12-02, visual guide).** Corner radii are 4 (stamps), 8 (controls: a button, a field, a link drawn as a button) and 12 (surfaces: cards, panels, sheets); a pill or a circle keeps its own radius. Spacing is 4, 8, 12, 16 and 24. A one-off pass snapped about 800 inline radii and about 1,200 paddings and gaps that were ONE pixel off the scale (5, 7, 9, 11, 13, 15); values two pixels off both ways (6, 10, 14) were left at first, then ROUNDED UP in a second pass (owner, 2026-12-09: "round up"): about 1,780 paddings, gaps and radii, 6 to 8, 10 to 12, 14 to 16, so no tap area shrank; a 14px radius stays (the radius scale stops at 12 and a radius is never reduced blind), and 7 radii were left because the box writes its own height and the new radius would have turned it into a pill. Styles written in plain .js modules were not touched, apart from the shared button and field styles. Three rules the pass followed, to follow by hand in new code: never change the radius of a box that is a pill or a circle (radius at least 45% of its height); never reduce a radius when the box's height is not written in the same style; never shrink a control's padding unless it declares a 44px minimum height of its own. New code picks from the scales. A negative margin that cancels a parent's padding (a full-bleed band: the Climbs and area search bars, the forecast day strip, a group card banner; a link button pulled flush) must move WITH that padding: the round-up left five 2px short until #4310, so grep for the old value when a padding changes. The 20px tick boxes use the 4px stamp radius, so they still read as boxes, not radios.
- **Notifications show once on Home (2026-12-25).** `TodayTab` hides its own Notifications row when `useFullWidth()` and `useWideScreen()` are both true, which is exactly when `WideRail` draws the same list beside it. A sheet or screen title is in `FONT_DISPLAY` at 20px, uppercase; the bottom bar marks the current tab with orange alone.
- **A picked row or chip is never a navy fill (2026-12-25).** Picked is an orange edge on nothing (`btnChip` in `lib/buttonStyles.js` carries it); a row that is "you" or "here" (your row on Ranks, the current row in the area tree) is the card colour with a 1px orange edge. Navy stays only on small badges and pills that state a fact. **The buttons drawn on a map are the exception** (2026-12-30): a chosen layer, Slope or Relief button keeps the dark fill inside its orange edge, because with no fill the pale street map showed through its white words.
- **Fewer boxes on every page (owner 2026-12-26, picked from a page-by-page mock-up: "do all that you recommend but leave log a climb alone").** Home and Climbs set the look; every other page now follows one of two. **Open rows**, on a screen that is a list (Friends, Crews › Find, Groups and an open group or event, the Logbook's four views, your Profile and another climber's, Ranks, Notifications, Settings, a route's Reports, Find and Photos): no box, a thin `C.borderLight` rule between one thing and the next, and each section headed in the display face (18px, uppercase). **Quiet cards**, on a page made of unlike sections (a route's Overview, Plan and Safety, the area page, a crew card and its steps, Requests, the Menu): one soft `C.card` panel per section with no outline and no shadow, and nothing boxed inside it. A box keeps its edge only when the edge SAYS something: a new request, a crew that is ready (green), a known hazard, a weather alert, the picked tile. The shared definitions carry it (`CARD` in `lib/cardStyles.js`, `card`/`areaSheet` in `lib/AreaPageSections.jsx`), so a new section drawn with them is already quiet. **Log a climb is untouched**, by the owner's word. The route's Conditions tab has its own, newer rule (one verdict card, every other section open: #4884) and this pass leaves it exactly as that left it. Not yet walked, so still in the old look wherever they draw their own box: most pop-ups and edit sheets, the website-width layouts, and sections that only appear on data the test climbs do not have. `scripts/oneoff/probe-pages-look.mjs` photographs every page from sample data (no database) and is how the next pass should be checked.
- **Fewer boxes, second pass: pop-ups, sheets and fuller data (2026-12-26, #4888's leftover list).** The same two looks now reach what opens over a page. **Open rows** in a pop-up that is a list: the Settings rows themselves and every row of Privacy & safety, Notifications, Your data, Legal & help and Your conditions; Manage areas; Messages (rows, Coming up, the search hits, with COMING UP and CHATS headed in the display face); Calendar days; Challenges & lists; Vouches you've given; a climber's profile (invite list, crews, shared objectives); Your posts and Saved posts; the note at the top of Add an area, Add or fix info, Raise a warning, Wrong place?, Your contributions and Create a group. **Quiet cards** on the sections only fuller data draws: a route's rappel table and rappel rows, gear check and gear safety, night by night, partner requirements, link-ups, pairs well with, climber beta, the crag walk-in and crag facts, an area's reports. An edge is kept only where it is a state: an open rappel or pitch row, a hazard report, a completed list, a pinned state, the dashed "not settled" day, the green "you both want" card. Choice buttons (report reasons, kinds, privacy choices), field labels, the calendar grid, the share card and the Contribute form's tinted category cards are as they were, and so are Log a climb, the trip report viewer, Home, Climbs and the route's Conditions tab. The website-width layouts draw the same components, so they follow without a change of their own. Walked with `scripts/oneoff/probe-pages-look.mjs` (41 pop-ups and 14 pages at 1440px, on made-up sample data), applied with `scripts/oneoff/pages-look-apply.mjs`.
- **Fewer boxes, third pass: the pop-ups sample data could not open (2026-12-26, the second pass's leftover list).** Nineteen pop-ups could not be photographed from sample data, so their boxes were read from the source with `scripts/oneoff/list-boxes-in-source.mjs` (every element whose inline style draws an outline or a card fill, with the pop-up it sits in). **Open rows:** Your places (`YourPlacesPage`; the tick says what is picked, so the row has no edge), the saved climbs in `CreateCrewSheet`, the climbs of `SharedListView`, the crewmates in `TripRecapSheet`, archived crews in Past crews, and the All crews search list. **Quiet cards:** a past crew's card (its Stay in touch block is a ruled part of the card, not a box inside it), a recorded track in `RouteTracksPanel` (the track's own colour still edges a track drawn on the map: that edge is a state), the summary at the top of `TripReplySheet`, the no-tracks note, the Crews form around an objective hint. **Plain text:** the intro of `WallOrderSuggest` and the trip recap's closed note. **Nothing to change**, because they draw only buttons, choice buttons, text fields and warning colours: `FireAlertSheet`, `SkillGuideSheet`, the safety notice appeal, Join group, Post options, `CommentMenu`, Remove member, `GroupEventForm`, crew chat; Mutual connections and Share post were open rows already. The probe gained steps and sample data for Past crews, All crews, recorded tracks on Plan, Your places, the Create crew sheet, the shared list, the trip recap and Your side, and all eight were photographed and read. A later fix to the probe (its tap now clicks a covered or swiped-away button through the page, the sample crag no longer lists itself as its own sub-area, and the website-width Settings steps take the Menu row, not the footer link) opened the last eight screens it could not reach: the wall order sheet, Skill guide, event form, Remove member, and Settings, Privacy & safety, Manage areas and Edit profile at 1440px. A full run now ends with no failed step.
- **One set of buttons (owner 2026-12-25, approved from a mockup: "we need the buttons but it doesn't look clean. make it on brand").** A screen or card has ONE solid button and every other action steps back. `lib/buttonStyles.js`: `BTN_MAIN` is the one thing to do next (the solid orange on its ledge) and replaces navy `BTN_PRIMARY` as the main button (the 2026-11-04 choice, superseded; a screen moves over when it is restyled, never blind, because the area page's Route finder, Objectives and Map are not orange by a dated decision); `BTN_QUIET` is every other boxed action, a thin outline on nothing in plain text colour; `BTN_GOES` is anything that only takes you somewhere (Profile, Crew, Group), blue text with no box; `BTN_GO` stays green for yes to a person or logging a climb, with `BTN_QUIET` for the no beside it. All are at least 44px tall. Moved so far: Requests (`CrewRequestsView`), the crew card (`lib/CrewCard.jsx`: *Crew chat* is an outline, so the next step is the card's one orange button), and on the route page *Add a topo photo*, *Contribute* and *Wrong place?*; the section *Edit* button (`editBtnStyle` in `lib/areaChrome.jsx`, shared with the area page) is a blue text link at the same 28px height. The route tabs and the Save, Rate, Share, Log, Find row are unchanged. Second batch (same day, button look only, no layout change): Friends (`CrewFriendsView`: Message, Vouch, Invite to crew, Find more friends and Add friend are outlines; See all is a link), Edit profile (`lib/EditProfileScreen.jsx`: Cancel, Add certification and Add are outlines; Save keeps the solid orange with no blue edge), Groups (`GroupsTab`: Create group and Start a group are `BTN_MAIN`; Cancel, Every place and Change are outlines), saved lists (`lib/ListsManager.jsx`: Add climbs is `BTN_MAIN`; Edit name & description, Cancel and Create custom list are outlines) and Suggest an edit (`SuggestFix`: Add pitch, Add waypoint, Start from this text and Cancel are outlines). A SWITCH BETWEEN VIEWS is words with an orange underline (owner 2026-12-25, approved from a second mockup): `VIEW_TAB` in `lib/buttonStyles.js`, drawn by `CrewsViewSwitch` (Mine, Find; its icons are gone) and by the Groups strip in `GroupsTab` (Your groups, Events, Discover). The current one keeps `aria-current`. NOT moved yet, on purpose: filter chips, which show a selected state in navy on some screens and green on others (they need their own pictures and `check:selected-state`), and the route page's tabs. **Third batch (2026-12-25, owner: "do all"):** the last navy main buttons are gone. `BTN_PRIMARY` keeps one user, the "Selected" state of Find's invite picker, until the chips are decided. About 70 hand-written navy buttons in 50 files (the crew card, Find, a climber's profile, float plans, notifications, Settings, the Logbook and others) are thin outlines; the few that are a screen's one action (Log your first climb, Find climbs, Sign in, Add a climb on an empty area, the next step of Start a crew, Create event, View tracks on the map) are the solid orange. On My ascents View is the outline and Edit a link; on Profile, Edit profile and Settings are both outlines; Home's Get started rows are outlines, so Home has one solid button. Filter chips, the remove chips in the route finder, the photo viewer's Save and the area tree's arrows were left as they were. **One look for "on" (2026-12-25, look A of the chips and tab bars mockup):** a picked chip is an orange edge (`C.brand`) on nothing with bright text, never a navy fill; about 105 chips in 56 files moved, and Edit profile's discipline and belay chips moved from green. A tab bar is words with an orange underline: the Logbook's four sections use `VIEW_TAB`, its Saved strip and the route page's tab bar use the same underline in the body face. Green fills that mean yes or done (Friend, Listed, Saved, a day you can make) were not touched. **Quiet labels (2026-12-25, look A of the headings mockup):** the small capital label colour `C.label` is the muted grey, not orange, so the only orange on a screen is the main button, a picked chip and where you are. Small capital labels that were blue (and the crew card's label, which took its discipline's colour) use `C.label` too; amber and green ones keep their meaning. 21 navy info boxes are plain cards. On Crews, "Your crews" is in the display face and the All crews box is a plain outline.
- **The solid action button has one fill and a ledge (2026-11-24, visual guide's Button item).** About 130 buttons each wrote the solid orange inline, so the guide's primary look had nowhere to live. `SOLID_FILL` in `lib/buttonStyles.js` is the fill plus a 2px ledge of a darker orange (`C.actionEdge`), so the main action reads as a key and not a flat tile; a button that is solid only while it can act takes `SOLID_LEDGE` on that same condition, so a greyed-out one has no ledge. It is a style, not a `<Button>` component, for the reason `lib/buttonStyles.js` already records: several guards read each site's own `<button>`, label and `aria-label` from source. A toggle that fills with this colour when on (a picked day, a map mode, a checkbox) gets no ledge: a ledge says press me, and a selected state is not an action. Each site keeps its own size and shape; unifying those is separate.
- **A solid button sinks onto its ledge while pressed** (owner 2026-12-26, the "alive and interactive" mock-ups): held, its face moves down the ledge's 2px and the ledge is gone, in place of the small shrink every other button gives. One rule in `index.html`, matched by the ledge itself as the browser writes it back (`button[style*="0px 2px 0px"]`), so every `SOLID_FILL` button has it and nothing else does; change `SOLID_LEDGE` and that selector changes with it. Under reduced motion it does not move, and dims like any other button.
- **One surface (2026-11-23, in progress screen by screen).** A bordered card does not hold another bordered box. Inside a card, rows are separated by a hairline (`C.borderLight`) or by space; only real buttons keep an outline. Done so far: Home (`src/components/TodayTab.tsx`: the setup tiles and the friend-activity climb line). Crews (`lib/CrewCard.jsx`: the next-step panel, the join requests and their notes, the step rows). The route page (`lib/dayStyles.js`, `lib/HourTiles.jsx`, `src/components/HourChartCard.tsx`, `src/components/DayByDay.tsx`, `src/components/ForecastBox.tsx`, `src/components/TechStats.tsx`, `src/components/RouteBreakdown.tsx`: day and hour readings, chart sections, facts tiles, breakdown rows). Partners (`lib/PartnerSearch.jsx`: shared objectives), Profile (`src/components/SpeedProfile.tsx`), Logbook (`lib/ListsManager.jsx`: My Objectives has no wrapper card). Checked and already one level deep: the crew step sheets, the route page's Reports, Safety and Find tabs, the Menu, Ranks, Logbook Completed. Also done: the edit sheet's "On the app now" (`src/components/SuggestFix.tsx`), an opened route-breakdown row (tiles, pitch gear, the empty photo note), the weather panel's day cells, and a custom list's rows. A cell rule is `C.border`, not `C.borderLight`, which disappears on a selected fill; a value that is blue for data (rain) turns to the text colour on a selected blue fill. The crew card's step rows and its next-step panel are divided by `C.border`, not the hairline (owner 2026-11-23: "make each step have a more pronounced border"), so its steps read as separate. Border colours were raised the same day (`C.borderLight` `#433e37`, `C.border` `#514a41`, `C.borderHi` `#635b50`) because the old ones measured 1.10:1 and 1.29:1 against a card. A disabled button filled with `C.border` labels itself in `C.textSub` (4.9:1), not `C.textMuted` (3.3:1 on that fill). A TEXT FIELD (an input, textarea or select; not a checkbox, radio, range or file picker) is outlined in `C.field` (`#776e62`), never `C.border`: its outline is the only thing that shows where it is, so it must clear WCAG 1.4.11's 3:1 against the page, surface, card and blue panel (3.77 / 3.51 / 3.27 / 3.09). Dividers and buttons with a text label keep `C.border`. The shared `INPUT` style (`lib/buttonStyles.js`) already uses it; a new field writes `C.field`, and `check:field-outline` (in build) fails a field whose style, or the style variable it names, uses `C.border`.
- **The rope (2026-11-23, first surface).** A sequence a party moves through is drawn as one rope: a 2px `C.brand` line with a knot (a pill in `FONT_MONO`, 2px outline) at each stop, no box and no rail per row. Done: the route page's ROUTE BREAKDOWN (`src/components/RouteBreakdown.tsx`). Also done: the trip plan's days (`src/components/ItineraryView.tsx`: the DAY tag is the knot, and the line leaves from under it across the gap to the next day's knot; until 2026-11-25 the card's left edge was the line, which the no-stripe rule below removed) and the crew card's step strip (`lib/CrewCard.jsx`: orange where the crew has been, the current step an open knot, a done step keeps its green tick). Also done: the waypoint list (`src/components/WaypointList.tsx`: the gap between two cards is the line, under the waypoint icons, carrying the distance and gain from the last one) and the planner's leg rows (`src/components/Calculator.tsx`: numbered knots). The rope is decoration and is never drawn on a map; a route line is still a recorded track or nothing.
- **The selected look (2026-11-23).** A selected tab, segment or chip is `C.blueBg` (a cool tint) with a `C.blue` outline and `C.onSolid` text, and says so with `aria-current` or `aria-pressed`. `C.actionSolid` (the orange) is for the action a screen wants taken, an enabled primary button, a ticked box or the picked calendar day, never for which tab is showing. A selector with no border of its own draws the outline as an inset `boxShadow` (`LoginScreen`, `RouteFinderPanel`).
- **No left stripes; knot, glow and panel instead (2026-11-25).** Owner: "I don't like the thick line on the left side of boxes. Remove all of those and find something more unique." No box carries a coloured line of 2px or more down its left side (`check:no-left-stripes`, in build). `lib/accents.js` holds the three looks that replaced the 82 stripes: `knotHead(tone)` / `knotMark(tone)`, the rope's knot (an open 9px ring, 2px outline) before a heading, in `C.brand` unless the heading has a tone (amber for what waits on others, teal for friend requests, green for Hardest logged, a fire level's colour); `glowCard(tone, base)`, a callout card lit from its top-left corner (a radial tint of its colour over the card fill, the sign-in glow's language) with a tinted 1px outline; `noteBox(tone, surface)`, an aside as a soft tinted panel with rounded corners and no border (the one-surface rule). A selected row (a leaderboard's own row, a conditions day) is outlined all round, the selected look below. 1px left rules between stat cells stay: they are dividers, not stripes. Design systems that drop the stripe do the same thing (a tinted background and border, an icon carrying the tone); the knot is ours.
- **Section headings (2026-11-23).** One look in four places: `SL` (`ClimbMatchCore.jsx`), `CardHead` (`src/components/CardHead.tsx`), `Head` (`src/components/Head.tsx`) and Home's `hd` style in `src/components/TodayTab.tsx`; 62 inline copies in 30 other files carry the same values. Barlow Condensed (`FONT_DISPLAY`), weight 600, capitals, 16 to 18px. No mark by default; `CardHead` draws a knot only for a `tone`. The capitals are CSS: the title text in the source is unchanged, because `headKey()` looks a section's confidence up by it.
- **The sign-in look carries into the app.** Every screen header (`ScreenHero`, `lib/ScreenHero.jsx`) wears the sign-in screen's top glow (`HERO_BG`, `HERO_SHEEN`; a warm orange since the 2026-11-23 palette, blue before), as do the Me card, a climber's profile header and an area without a cover photo. Home's banner has the sign-in background itself (`HOME_GLOW`) and the mark (`BrandMark`, `src/components/BrandMark.tsx`) beside the wordmark; the Menu's header is the mark and wordmark too. The icon squares in the phone header (Menu at the left; Saved, Notifications, Upcoming climbs and Messages at the right) are one plain dark style with a 1.5px `C.field` outline (owner 2026-11-25: "a more prominent border on the top buttons ... same with jump back in boxes"; `C.field` clears WCAG 2.2's 3:1 non-text contrast on the page, the header and a card, where `C.border` was about 2:1), and Home's four Jump back in tiles wear the same outline; their count badges carry the colour. Disclosure rows end in one chevron (`Chevron`, `src/components/Chevron.tsx`) instead of ▸/▾ text glyphs. Each header's line under the title is one short line. **The five top tabs have no boxed header** (owner, 2026-10-25): Climbs, Partners, Crew, Logbook and Ranks render `ScreenHero` with `quiet`, which drops the box and the big title (the title stays as a visually hidden `<h1>` for screen readers) and keeps the one-line caption as plain muted text, with Ranks' "?" beside it. The sub-tab bar names the view; the Logbook's unreadable-count warning stays in the caption.
- **One Edit button, one chevron.** Every section's Edit control — route, area, résumé, a pitch row (not Profile, which has only its *Edit profile* button) — is the outlined `editBtnStyle` with a blue pencil (`EditPencil`, `lib/areaChrome.jsx`), never a filled blue pill. It is drawn 28px tall (32 until 2026-12-24; owner: "slightly smaller"), and `lib/tapSlop.js` keeps its touch area at 44px. Open/close markers and the arrow at the end of a tappable row are `Chevron` (an `inline` mode sits in a line of text), grey at a row's end; blue only on an active control. Screen titles are sentence case.
- **No emoji, one button shape (polish round 3, 2026-10-25).** The app draws no emoji anywhere — an icon is an `ActionIcon` (`aria-hidden`, beside the words) or there is none; `Lbl` swaps a leading emoji it knows for its icon and drops one it does not; the one exception, since 2026-11-05, is reactions: emoji (`REACTIONS[].e`) in Facebook's floating bar (`ReactionPicker`) and stacked on the count line; route-tag chips, risk levels and challenge lists carry ActionIcon names. `check:no-emoji` holds the line. No typed › / → / ▸ / ▾ at a row end or on a toggle — `Chevron` everywhere (breadcrumb separators, month arrows and "→" inside a sentence stay text). A solid primary button takes its geometry from `lib/buttonStyles.js`: `BTN_SM` in a row, `BTN_LG` full width.
- **Loading rows, empty states, one card corner, palette tokens (polish round 4, 2026-10-25).** A section whose read is in flight shows `LoadingRows` (`src/components/LoadingRows.tsx`): its "Loading …" line (kept as real text — `render-settle.mjs` and `check:zero` read it) over pulsing grey placeholder rows, still under reduced motion. A list with nothing in it shows `EmptyState` (`src/components/EmptyState.tsx`): a muted `ActionIcon` in a circle over the unchanged sentence, with an optional next step. The full-screen list pages draw it too, through `ListPageEmpty` (`src/components/ListPage.tsx`, search icon by default), since 2026-11-23. Cards (`background:C.card` + a border) round at 12; smaller inner boxes keep 8–10. White text on a solid fill is `C.onSolid`, and a pop-up's backdrop is `C.scrim` (0.6) or `C.scrimStrong` (0.88, photo viewers) — `lib/GpsSubmissionModal.jsx` keeps its own local palette.
- **One block for a list's four states, one switch (2026-12-24).** `ListState` (`src/components/ListState.tsx`) decides between loading, could not load, nothing here and the list; all four are required, so a screen cannot leave one out, and a failure wins. On the review desk's queues, the Conditions sections, the Climbs search, climbers in Find and a profile's lists; the rest move as they are touched. `Switch` (`src/components/Switch.tsx`) is every on/off switch in Settings, Edit profile and setup; `check:control-names` fails on one drawn by hand.
- **One full-screen layer for pop-ups (2026-12-24).** `PopupFrame` (`src/components/PopupFrame.tsx`) draws the layer a pop-up sits on: `page` and `column` (an opaque screen), `sheet` (a panel from the bottom) or `card` (a panel from the top). 64 pop-ups use it; the maps, photo viewers and the few with a look of their own keep theirs. `lib/wideLayout.js` finds pop-ups by these styles, so a change to one is a change to every pop-up on the website too.
- **A small drawing over some empty lists (2026-12-16 design board).** `EmptyDrawing` (`src/components/EmptyDrawing.tsx`, `kind`: ridge, page, rope, cairn, peak) is a 96×48 aria-hidden line drawing — field-grey strokes, a dashed part, one brand-orange accent — over the unchanged sentence; `EmptyState` takes it as `art`, in place of its icon circle. Drawn on: Ranks, a board nobody is on (ridge) and Top climbs with none in scope (peak), `lib/Leaderboards.jsx`; the empty logbook (page), `lib/MyAscents.jsx`; the partner search's *Ways to find a partner* card, which is the route Find tab's empty answer (rope), `lib/PartnerSearch.jsx`, and the seed route list's *No partners listed yet* (`RoutePartnersTab`); a search with no match (cairn) in the Climbs search (`DbSearchSplit`, `SearchSplit`), Messages (`lib/Inbox.jsx`, chats by name) and Crews (`CrewListView`, *No crews match*). **Never on a failed read**: those keep their own mark and wording, so an unread list never looks empty.
- **A touch just off a small control still reaches it (2026-10-28).** Most controls are drawn under 44px (a route-page section toggle is 29px), so `installTapSlop` (`lib/tapSlop.js`, called once in `main.jsx`) sends a touch whose click landed on nothing tappable to the nearest control whose 44px box, centred on it, holds the touch. Every control competes on distance whatever its size, so a nearer big button keeps its tap; a tie, a mouse, a keyboard click, a hit on a control, and a tap inside a map, chart or field are left alone. The browser snaps a tap to a control under the finger first (Chrome and Safari both do), so this only reaches the taps that snap misses.
- **Every box-shaped button is at least 40px tall (2026-10-29).** Owner note: "the overall near me friends and by area boxes should be bigger. Find other places where the box is too small." One rule in `index.html`, beside the 44px `select` rule, gives any `<button>` that draws a border-radius and a 3-8px padding a 40px `min-height` (Material 3's button height): skill and belay chips, discipline and country pickers, Accept / Decline / Vouch / Remove, the route page's Fill in the missing chips, Report the road. Left alone: switches, buttons with their own height, map overlays (`position: absolute`), text links styled as buttons (no radius), and flex buttons that do not centre their content. An inline `minHeight` still wins. Measured by `scripts/oneoff/measure-target-size.mjs` (every tab, the route page, 70 popups).
- **Phone fit, measured screen by screen (mobile audit, 2026-12-24).** Owner note: "Audit every page (Home, Climbs, Partners, Crews, Groups, Logbook, Ranks, Profile) for mobile responsiveness. Fix any text that overflows, buttons that are hard to tap with a thumb, or spacing that looks uneven." `scripts/oneoff/probe-mobile-fit.mjs` walks the eight screens and their sub-views, a state, two area pages, the route page's seven tabs, Friends, Requests and the Menu as a populated account at 390, 360 and 320px, and measures what `check:overflow` and `check:axe` do not: text cut off inside its own box, text drawn over other text, a control a finger reaches over less than 44px (Apple asks 44pt, Material 48dp; WCAG 2.5.8's 24px is the floor), and uneven insets and gaps. The rules it left behind:
  - **A pair of dropdowns shares a row only while both show their text whole.** A dropdown never grows for its chosen option, so the pair stacks instead of cutting: the country and state boxes on Climbs (`StatePicker`, whose floor is the longer of the two texts) and in the area picker (`AreaRegionSelect`), the Planner's four inputs (`Calculator`, never more than two across), and the *Sort* dropdown on an area's list, which drops under its heading when its widest choice cannot fit beside it (`AreaChildrenList`).
  - **A row that runs out of room wraps; it does not squeeze or cut.** The crew card's who-is-in row (the day chip drops under the names) and an open crew's *Who's in* row, the three labels on the Ranks ridge (the number and its unit, no "…"), the day table of FORECAST MODELS (the snow line wraps under the rain line instead of running into the freezing level), and an empty area fact's label (*WALK-IN* stays one word).
  - **Small controls got room where the drawing allowed it.** The grade spread's tap columns sit on their bars and touch each other (a strip between two columns used to open nothing), and its discipline tabs reach into the space beside them; text links that were 12 to 19px tall have a touch box (the route and area name and the area under it in the sticky top bar, 24px each; *See all friends*, *See them under Objectives*, *Add the wall order*, *Turn listing on*); rows and chips went to 36 to 44px (OPEN IN NAVIGATION APP rows and the outside-forecast links 44px, *Climbs here by type* rows, curated-list chips and a climber card's climbs and vouches chips 36px, a top contributor's row 44px where it opens a profile, the Menu's View, Edit and Share profile 40px, a section's wrong-info flag 34px, the map's layer buttons 36px since `lib/tapSlop.js` never acts inside a map).
  - **Left as drawn, on purpose:** the five top-bar icons on a route or area page (32px wide, 44px of reach tall; widening them takes the room the climb's name was given on 2026-12-16), a chart's columns (16 grades or 12 months across one phone cannot each be 44px wide; they touch, so no tap is lost), the text-formatting toolbar (36px of reach each), the area header's 34px buttons (owner-sized 2026-11-14 and 2026-11-18) and the map tiles' credit links.


**Nothing moves on its own** (owner, 2026-12-02 restyle: "make it not look like AI slop"). The
`cm-pulse` animation is gone from `index.html` and from every screen that used it: the online dot on
an avatar (`src/components/Av.tsx`), *viewing now* (`lib/RouteStats.jsx`), the live dot on the
conditions summary (`src/components/ConsensusPanel.tsx`), *In sun now* (`src/components/AspectSunPanel.tsx`),
a crew's *Ready* badge on the Calendar and a fresh report on Objectives. Each is a still dot or badge
now. Decorative diagonal gradients went with it (the profile avatar ring, the group cover, the résumé
header are flat fills); the gradients left are fades and scrims that do a job. Empty-state lines are
two plain sentences rather than one joined by a long dash.

### The message at the top of the screen (the toast)

One message at a time, at the top (`showToast` in `ClimbMatch.jsx`; other files receive it as `showToast`,
`notify`, `say`, `tell` or `onToast`, and `save()` raises its `done` and failure text through it). Since
2026-12-26 (owner note: "Reduce the pop up ... figure out what should pop up and what shouldn't") **it pops up
only when the screen cannot tell you on its own**:

- **It pops up** when something failed or was refused, or a tap could do nothing yet (sign in first, the crew is
  full, still loading); when it worked only part way (kept on this device until you sign in, saved but not your
  zip code); when it went somewhere you cannot see (sent to another climber, sent for review, reported, copied,
  downloaded); when it carries a consequence the screen does not show (the crew is disbanded for everyone,
  banned so they cannot ask again, a vote that is 2 of 3, still listed for partners); and when it offers Undo.
- **It does not pop up** when the control you tapped already shows the new state (a switch, Save, Kudos, a star
  rating, RSVP, a day you picked, a hazard vote); when what you added, changed or removed is in front of you (a
  photo, a list, a post, a plan, an event, group settings, a friend removed, a request you declined or
  withdrew, a group you joined or left); when the app is already taking you there (a shared link opening, an
  accepted invite opening its crew, signing out); or when the bell already says it (a crew invite waiting).
- Kept on purpose though the screen shows the result: *Saving your profile…* then *Profile saved* (the editor
  closes on the tap and the write is slow), *Logged — saved to your logbook* (the log form closes and nothing
  else confirms it). The two celebrations, Badge earned and Crew ready, are rare and are sheets of their own since 2026-12-26 (`BadgeEarnedMoment`, `CrewReadyMoment`), not messages.

A new success message has to fit the first list. About 105 that did not were removed in that pass.

## 2. How it works
`useWideScreen()` / `useFullWidth()` (in `lib/wideLayout.js`) are `matchMedia` hooks on `WIDE_MIN` (1024)
and `FULL_MIN` (1280). `wideGeom(full)` computes every horizontal position of the shell as CSS lengths;
`wideColumn`, `wideRail`, `wideTopBar`, `wideTopRow` and `wideNavStrip` turn it into styles; `HEAD_H` (64 + 48) is where everything under the header starts. When `wide`
is false none is applied, so phone styles are unchanged. Inline styles cannot take media queries, and
CLAUDE.md rules out a styling library, so the breakpoints are decided in JS. The two things inline styles
cannot do — hover, and re-shaping every existing bottom sheet and full-screen view — are `wideCss(g)`, a stylesheet App mounts
only while `wide`; the sheet rule matches the sheets' own serialised inline style
(`align-items: flex-end`). Neither nav draws a count: the desktop nav strip has had none since 2026-11-11, and the phone's bottom bar lost its last one (Crews: requests + invites + unread chats + days to confirm, `navBadge`) on 2026-11-25 (owner: "remove the numbers from the bottom sticky thing ... so it's totally off the app"). Each tab's accessible name is its label alone. Those counts still show where they belong: unread on the Messages icon, requests and invites on the bell and in Requests, days to confirm on the crew card.
`index.html` repeats the numbers in `@media (min-width: 1024px)` / `(min-width: 1280px)` blocks so the
boot shell already has the website's shape.

**Views as pages.** The phone views share one inline shape — `position:fixed; inset:0; maxWidth:520`
(`check:overlay-width-cap` keeps them to it) — so `wideCss` places that shape in the column. The
views `App` used to RETURN early (`legal`, `editDraft`, `calOpen`,
`inboxOpen`; the two guide screens were removed 2026-11-14) are built as elements (`_vLegal` … `_vInbox`); a phone still returns them alone, while a
desktop draws `_pageView` in the column in place of `#appscroll` (Terms still replaces everything when
signed out). `coveringLayer` counts a cover that starts under the top bar.

The search, the rail, the avatar menu, the footer and `DocTitle` live in `lib/DesktopShell.jsx`. The search uses the
same `useRouteSearch` / `usePlaceSearch` the pickers use, and says so when a search fails rather than
showing "no matches".

**A new page opens at the top** (owner 2026-11-19; the exception is a control that edits one specific field, or a link to one
spot). Three mechanisms keep it:
- *The page.* `scrollAppTop` in `ClimbMatch.jsx` runs on `tab`, `selRoute`, `selArea`, `routeView`, `safetyCrew`, `crewView`,
  `logbookTab`, `partnersMode` and `groupsTab`; `RouteDetail.jsx` does the same for its own sub-tab, and
  `scrollAppToTop` (`lib/climbsReturn.js`) covers navigation App cannot see (the area browser, the Ranks area picker).
- *A popup* is built fresh on every open, so it starts at its top by itself.
- *A pane that stays mounted while its content becomes another page* is sent back by `usePaneTop(ref, dep)`
  (`lib/usePaneTop.js`; `null` for the ref means the page): Profile / Activity (`MeTab`), the safety views (`lib/SafetyTab.jsx`) and questionnaire steps,
  onboarding steps, the Inbox tabs, the sign-in screen's modes (`lib/AuthModal.jsx`), the new-list steps
  (`lib/ListsManager.jsx`), another climber in the open profile sheet (`FullProfile`) and another group in the open group page.
  A chat thread opens at its NEWEST message instead (`_threadKey` in `ClimbMatch.jsx`).

Left where they are on purpose: an edit pencil lands on its field (the route and area edit sheets, the profile editor, *Edit
report* on a typed write-up), jump links and notification or shared links land on their target, coming back to Climbs restores
where you were (`restoreAppScroll`), closing a popup returns the page behind to where it was, and filters or toggles on one page
(the Saved chips, the Logbook's Table / Cards, the partner and crew finders' search-by, the tabs inside a group page or a
profile, whose tab bar sits under the cover unpinned so the content already starts where you tapped) keep your place.
`check:pinned-dismiss` fails a popup that opens scrolled; a reused pane is not walked by any guard.

**The scroll-lock trap.** `lib/dialogA11y.js` locks the page behind any fixed, opaque, full-height
element, which is how it spots a popup. The old left sidebar was all three, so it froze every desktop page
until #2560 taught the lock to skip `role="navigation"`. The header (not full height), the rail (starts
below the header) and the side ad (not full height) do not trip it. Any new fixed desktop panel must not either.

**Focus on open and close.** When a dialog opens, the same hook moves focus to its first control,
unless the dialog already holds focus (an `autoFocus` field, such as the Name box of *New custom
list*): that field keeps it. On close, focus goes back to the control that opened the dialog. That
control is read from the last `focusout` outside any dialog, because an `autoFocus` field has already
taken focus from it by the time the hook looks.

## 3. Files
| File | Key symbols |
|---|---|
| `lib/hideOnScroll.js` | `useHideOnScroll` |
| `lib/wideLayout.js` | `useWideScreen`, `useFullWidth`, `useAdSideWidth`, `wideGeom`, `wideColumn`, `wideRail`, `wideTopBar`, `wideTopRow`, `wideNavStrip`, `wideCss`, `WIDE_MIN`, `FULL_MIN`, `AD_SIDE_MIN`, `TOP_H`, `NAV_H`, `HEAD_H` |
| `lib/MonthGrid.jsx` | `MonthGrid` |
| `lib/DesktopShell.jsx` | `WideSearch`, `WideRail`, `AvatarMenu`, `WideFooter`, `DocTitle` |
| `lib/installPrompt.js` | `useInstallPrompt` |
| `lib/Ads.jsx` | `ADS_ON`, `adsActive`, `SideAd`, `RailAd`, `useRailFollow`, `FollowColumn` |
| `lib/dialogA11y.js` | `coveringLayer`, `pinDismiss`, `pinLayers`, `findPageBacks`, `PAGE_BACK_ATTR`, `STEP_BACK_ATTR` |
| `lib/pageBack.js` | `usePageBack` |
| `lib/tapSlop.js` | `installTapSlop`, `slopTarget`, `TAP_MIN` |
| `ClimbMatch.jsx` | `NAV`, `goTab`, `_inChat`, `_known`, `_openMe`, `_closePages`, `_pageView`, `_isAdPage`, `_avatarItems` |
| `src/components/AppMenu.tsx` | `AppMenu` — the Menu. What opens it stays in App, so Back closes it |
| `index.html` | `#cm-boot`, `.b-nav`, `#cm-splash` |
| `lib/BootSplash.jsx` | `BootSplash` |
| `lib/ScreenHero.jsx` | `ScreenHero`, `HERO_BG`, `HERO_SHEEN`, `HOME_GLOW` |
| `src/components/BrandMark.tsx` | `BrandMark` — the logo (2026-11-24): a twin-peak ridge that is also an M, the first strand in the brand orange and the second in chalk as in the wordmark, tied by a knot at the col drawn like the rope motif's knots. Drawn in a 64 box and scaled into a 24 one. The same drawing is copied in the boot splash (index.html and BootSplash), in onboarding, and in the favicon that the PNG app icons are generated from; the maskable icon holds it smaller, inside the launcher's safe circle (docs/codebase/deploy-and-icons.md). The Climbs tab keeps the mountain glyph, which was the logo until then |
| `src/components/Chevron.tsx` | `Chevron` |

## 4. Data
Layout only. The footer reads the states list (`useStates`); the search reads the catalog.

**Ads, desktop only** (owner 2026-11-04: "ads on route pages … as you scroll down, ads will be on the
left panel and right panels"; shipped on "go"; owner 2026-11-11: **both side panels are future ad space**,
so no layout may drop one). `lib/Ads.jsx`: a 160×600 in the **left margin** beside the centred block
(`SideAd`, fixed under the header, 24px left of the column; only at `AD_SIDE_MIN` = 1440px and up, where
the margin holds it) and a 300×600 **last in the rail** (`RailAd`, zoomed back to 1 so it is drawn at its
true size inside the rail's 1.1 zoom). Which pages draw them is one function, `_isAdPage` in
`ClimbMatch.jsx`: route pages only, for now. The phone never draws one. **Off until a publisher id is
set**: the build reads `VITE_ADSENSE_CLIENT` and the two unit ids `VITE_ADSENSE_SLOT_SIDE` /
`VITE_ADSENSE_SLOT_RAIL` from deploy.yml's repository variables (Google AdSense, the one network a static
Pages site can carry); unset, nothing renders, not even a label. Turning them on adds a sentence to the
Privacy Policy's *What we collect* (`ADS_ON` in `lib/LegalView.jsx`), so bump `POLICY_VERSION` in the same
change. On the dev server `?ads=preview` draws labelled placeholder boxes in the two slots.

**One scrollbar.** The side panels no longer scroll on their own (owner 2026-11-04: "it needs to be one
consistent scroll bar"): `useRailFollow` slides a panel's column up with the page's scroll, by at most the
distance to its ad's top (the widgets or the map scroll away, the ad stays in view) or, with no ad, the amount
the column overflows (its last card comes into view, then it stops), as Facebook's right column does. The
rail's widgets (`WideRail`) and the route page's rail (`FollowColumn` around `#cm-route-rail`) follow; the
left ad is fixed and always in view. The LEFT panel is the exception (owner 2026-11-14: "the area map on the left panel should have its own
scroll bar"): its area part (`#cm-left-panel`, the map and sub-area list) scrolls on its own, so the end of a long
list is in reach on a short page, with the left ad kept under it. Only while the area page has drawn its list there
(`LeftColumn`, lib/Ads.jsx; owner 2026-11-14: "the areas scroll should only scroll the areas when they are on areas
pages, otherwise you should be able to scroll if you are on the left panel"): on every other page the left panel
follows the page like the rail, and the wheel over it scrolls the page.

## 5. Connections
- **Menu** (`menuOpen`): the same Menu on both widths, full-screen on both.
- **Overlays**: `check:overlay-width-cap` still holds every full-screen view to 520px, except the desktop Menu (exempt `menu-wide`).

## 6. Guards
`check:boot` (boot NAV labels match `NAV`), `check:overlay-width-cap`, `check:bottom-panels`,
`check:zindex`, `check:tap-slop` (the touch widening stays installed), `check:overlay-fullscreen` (a popup covers the phone screen and holds the app behind still). `scripts/oneoff/probe-mobile-fit.mjs` is the hand-run phone-fit walk (cut text, overlapping text, tap reach, uneven spacing at 390, 360 and 320px); its notes are in `docs/guards/browser-walks.md`. The browser walks drive a phone-width window, except `check:overflow -- --width 1280`, which walks every tab, the route page and every openable overlay on the desktop website (`render-guards.yml` runs it beside the 390px walk).

## 7. Last significant change

- 2026-12-26: fewer boxes on every page (open rows or quiet cards, picked page by page from a mock-up); Log a climb left as it was.
- 2026-12-26: fewer boxes, second pass: pop-ups and sheets (Settings pages, Manage areas, Messages, Calendar, Challenges) are open rows; the sections fuller data draws (rappels, gear, link-ups) are quiet cards.
- 2026-12-26: fewer boxes, third pass: the pop-ups sample data could not open (Past crews, Your places, shared list, tracks, trip recap, Create crew) follow the same two looks, read from the source.
2026-11-14 header search (#3383): while a new query is pending the old rows dim and say *Searching…* (per section, with a per-section error line); a statement timeout (57014) is not retried three times; a click within 350 ms of the rows changing is ignored; the place half of a split query also matches the area name with Mountain / Peak / Spire / Tower / Dome after it (`splitPlaceSpellings`, lib/search.js), so "liberty bell beckey" finds the Beckey Route; *Show more climbs* stays visible at the bottom of the dropdown.
- **Phone fit audit** (owner note 2026-12-17, done 2026-12-24): every screen measured at 390, 360 and 320px with `scripts/oneoff/probe-mobile-fit.mjs`; dropdown pairs stack instead of cutting their text, squeezed rows wrap, and about thirty small controls got a bigger touch area. The list is under *Phone fit, measured screen by screen* in section 1.
- **A website header, a centred block** (owner 2026-11-11): the left sidebar's tabs became a nav strip under the top bar; the column and rail are centred together; *Your crews* (with their chats) and *Your groups* moved to the rail and its Direct chats left it; the avatar opens an account menu (☰ kept); the left ad moved to the margin beside the block and the rail ad is drawn at its true 300px. Decided for later: URLs for route pages (then profile URLs, after a security review); not now: nav drop-downs, hover cards, full-width data pages.
- **The desktop website is walked** (2026-10-28): `check:overflow` takes `--width`, and CI runs it at 1280px as well as 390px, so a desktop screen that scrolls sideways fails a check.
- **Small controls are easier to hit** (owner note 2026-10-28, "Some clicks links are small"): a touch that lands on nothing goes to the nearest small control within 44px (`lib/tapSlop.js`, installed in `main.jsx`); dropdowns are 44px tall, the waypoint map picker's layer buttons 34px, the fire map's layer chips and the Reports condition rows 36px, and sign-in's text links have a bigger touch box (`TEXT_TAP`). Measured with `scripts/oneoff/probe-tap-targets.mjs`.
- **The sign-in look, app-wide** (owner, 2026-10-24): header glow, branded Home banner and Menu header, plain top-right icons, one chevron, one-line header text, Logbook sort & filter folded, Climbs regions as cards on a phone.
- **Narrower desktop** (owner, 2026-10-22): 640px column, action buttons sized to their label, Messages pane 280px (380px since 2026-12-24).
- **Desktop phase 4e**: chats in the right rail (`RailChats` in `lib/DesktopShell.jsx`).
- **Desktop phase 4b**: the Calendar's month view (`MonthGrid`).
- **Desktop phase 2c**: Climbs region grid, two-per-row Groups lists, two-pane Messages with a chat drop-down; the footer's Shortcuts column and the sidebar's Profile row removed (owner).
- **Desktop phase 2a**: every full-screen view is a page in the column, the desktop nav leaves it, the
  bell is a drop-down, and Home's Alerts list is phone-only.
- **The website shell** (desktop phase 1 of 4, owner-decided 2026-10-21): top bar with search, sidebar
  with Groups/Profile/crews, right rail, footer, Menu drawer, centred popups, hover and page titles; the
  phone tab bar made soft.
- **2026-10-21, owner:** the desktop Menu fills the screen (was a 440px drawer); the sidebar's site links
  left for the footer; *Best day to climb* left the right rail (and the app altogether on 2026-11-05).

## 8. Known gaps
- **Phase 2**: shipped (pages, bell and chat drop-downs, route page, Climbs grid, two-per-row lists,
  two-pane Messages).
- **Phase 3**: public route and area pages with real web addresses. **Phase 4**: printable route
  page, compare routes, full-month calendar, draw an approach → GPX, chat list in the rail, logbook
  CSV, embeddable route card.
- Only `check:overflow` runs at desktop width; the other browser walks are phone-only.

## Layers: what opens must sit above what opened it (2026-12-26)

A pop-up that stays open while it opens another must be the LOWER layer, or the new one is drawn underneath and its ✕ is never reached. An audit of every pair (owner's note: “Do any other buttons don’t work?”) found five that broke this; each is fixed by closing the opener first (App state: its setter; a component's own page: `closeOwnPages()` in `lib/pageBus.js`) or by lowering the opener (Challenges, 97000 to 9870). `check:pinned-dismiss` presses every pop-up's way out, but it opens one overlay at a time, so it cannot see this class: when adding a control that opens a pop-up from inside another, compare the two `z` values by hand.

