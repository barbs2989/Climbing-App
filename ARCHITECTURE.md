# ARCHITECTURE — how data flows through ClimbMatch

CLAUDE.md describes the files and the screens. This page describes **where state lives, who
owns it, and how it reaches a component** — and records why there is deliberately no global
client store for UI state (no Zustand; one app-wide React Context, for auth only). Measured
2026-10-15 against `696f1a19`; the contexts re-checked 2026-10-29.

## The three homes for state

| Home | What lives there | Who reads it | How a component gets it |
|---|---|---|---|
| **1. The react-query cache** (`QueryClientProvider` in `main.jsx`) | Everything the database holds: profile, crews, messages, logs, connections, groups, vouches, routes, areas, contributions, comments, trip reports, verification, trust counts | 112 `useQuery` call sites across `ClimbMatch.jsx`, `RouteDetail.jsx`, `ClimbMatchCore.jsx` and `lib/` | Calls the hook from `lib/db.js` **where it needs the data** — no props. A write calls `invalidateQueries` (11 sites) and every reader refreshes |
| **2. `App`'s `useState`** (`ClimbMatch.jsx`, `export default function App`) | about 300 hooks (248 when first measured) of session/UI state: which tab, which route, which modal is open, form drafts, optimistic local copies, settings | Mostly the screen branch that renders inside `App` itself | Inline JSX inside `App` closes over it directly; extracted components receive it as props |
| **1b. `AuthContext`** (`AuthProvider` in `main.jsx`, `src/AuthContext.tsx`) | Who is signed in: the Supabase `session` (undefined until read, null signed out), `user`, `loading`, `login`/`logout` | `App`, the route page's topo and photo panels, the three guide screens | `useSession()` or `useAuth()`. ONE `onAuthStateChange` subscription for the whole app (each caller used to open its own) |
| **3. Module globals in `ClimbMatchCore.jsx`** | `ME`, `UNITS`, `DLOCALE`, `RESPONSE_RATES`, `DB_UID`, toast/celebration timers | Any helper or component, without props | Read the import. `App` writes them through the `__set_*` shims (ESM bindings are read-only) |

**Home 1 is already the global store.** Server state — the data that is genuinely shared across
screens — never drills: a screen that needs the climber's crews calls `useMyCrews()`; it does not
wait for `App` to hand them down. `App` also calls 84 data hooks of its own (`useMyCrews`,
`useFullProfile`, `useProfilesByIds`…), which is reading the shared cache, not owning a copy.

**Home 3 is a legacy sync, not a pattern.** `ME.* = …` at the top of `App` copies hook state
onto the global each render so helpers can read it. Never extend it (CLAUDE.md, "Do not write to
`ME` directly").

## The state schema in `App`

Grouped by domain; names are the `useState` variables. A new piece of UI state goes in the
group it belongs to, as a `useState` in `App`, per CLAUDE.md's "add a `useState` in `App`" rule.

- **Navigation** — `tab`, `selRoute`, `routeFrom`, `routeStack`, `routeSubTab`, `pendingSubTab`, `routeView`, `selArea`, `dbAreaCtx`, `dbAreaJump`, `stateJumpReq`, `crewView`, `logbookTab`, `partnersMode`, `msgBack`, `chatFromInbox`
- **Route browsing** — `filters`, `search`, `discSel`, `cragSort`, `cragFilter`, `areaTreeOpen`, `bookmarks`, `rankDisc`, `rankBoard`
- **Route-page local copies of contributions** — `localComments`, `routeRev`, `contribs`, `routeEdits`, `startLocEdits`, `waypointEdits`, `topoAnnotations`, `sunReports`, `condReports`, `cmLikes`, `cmReacts`
- **The climber** — `profile`, `editDraft`, `myAvail`, `mySpeedFtHr`, `verified`, `profileLoaded`, `profileReadFailed`, `profilePhotos`, `profilePhotoAlts`, `onboarded`, `authed`
- **The climber's climbs** — `logs`, `myItineraries`, `userLists`, `objDates`, `catches`, `givenVouches`, `kudosGiven`, `relLedger`
- **Social** — `connections`, `blocked`, `friendReqIn`, `friendReqOut`, `notifs`, `notifSeen`, `dismissedNotifs`
- **Crews and messages** — `crews`, `openCrewId`, `crewMsgs`, `crewUnread`, `dmUnread`, `msgs`, `chatWith`, `chatCrew`, `crewJoinReqs`, `crewTyping`, `safetyCrew`, `floatFocus`, `msgPaging`, `crewMsgMore`, `dmMore`
- **Groups and events** — `joinedGroups`, `createdGroups`, `openGroupId`, `groupPosts`, `groupMembers`, `groupMods`, `events`, `openEvent`, and their `group*` / `event*` drafts
- **Settings and privacy** — `units`, `dateFmt`, `notifPrefs`, `profileVis`, `showOnRanks`, `showRealName`, `showOnline`, `locPrecise`, `mutualsVisible`, `visibleWhileBrowsing`, `msgFrom`, `crewInviteFrom`, `resumePublic`
- **Offline states** — moved out of `App` on 2026-12-26: `lib/useOfflineStates.js` owns `downloadedStates`, `pinnedStates`, `pinsFor`, `dlLoaded`, `dlBusy`, `dlAll`, `dlTimes` and their handlers (see "State that has left `App`" below)
- **Overlays** (≈80 booleans and targets) — every `…Open`, `…Modal`, `…For`, `…Target`, `…Busy` flag: `menuOpen`, `settingsOpen`, `logModal`, `contribOpen`, `addRouteOpen`, `reportUser`, `appealTarget`, …
- **Feedback** — `toast`, `celebrate`

Most of these are read by exactly one screen. That is why they live in `App` and not in a store:
a store would give each of them a second address without giving any of them a second reader.

## State that has left `App` for a hook of its own

`App` is one function of about 300 pieces of state and 270 handlers. A piece of it can move out when it is a
**closed cluster**: state, the effects that keep it in step and the handlers that change it, which between them
read almost nothing else of `App`'s. Such a cluster becomes one file, `lib/use<Thing>.js`, with one
`export default function use<Thing>(o)`, called once in `App`, which hands it the few values it needs and takes
back the values and handlers the screens use. No screen changes.

| Hook | Owns | Handed | Returns |
|---|---|---|---|
| `lib/useOfflineStates.js` (2026-12-26) | the states on this device and the states pinned to the account, the one queue every write to the offline store goes through, the once-a-session refresh, the download of a state pinned on another device, the one-time seed | `uid`, `dbStateByName`, `regionWords`, `showToast`, `save` | `downloadedStates`, `pinnedStates`, `pinsFor`, `myPins`, `dlLoaded`, `dlBusy`, `dlAll`, `dlTimes`, `downloadState`, `updateState`, `updateAllStates`, `removeState`, `pinState`, `setAccountPins` |
| `lib/useCommentThreads.js` (2026-12-26) | which comment threads the open screen reads (the open climb, group, event, area, trip report), the list the screens draw, the not-yet-saved like and reaction, and the seven comment handlers | `uid`, `sessionRestoring`, `selRoute`, `openGroupId`, `groupPostsAll`, `openEvent`, `eventsAll`, `dbAreaCtx`, `report`, `meLive`, `showToast`, `save` | `comments`, `threadAccess`, `commentsUnavailable`, `areaCommentTargets`, `cmRefetch`, `setLocalComments`, `addComment`, `replyComment`, `editComment`, `deleteComment`, `modRemoveComment`, `likeComment`, `reactComment` |
| `lib/useMyItineraries.js` (2026-12-26) | the trip plans a climber saved for themselves, the read of the account's copy, save and delete; drops the plans when the account changes | `uid`, `wishlist`, `addToObjectives`, `showToast`, `save` | `myItineraries`, `itinsUnavailable`, `itinsLoading`, `saveMyItin`, `deleteMyItin` |
| `lib/usePushPermission.js` (2026-12-26) | phone notifications on this device: its state, the asking card, on and off, and the notification that opened the app | `uid`, `sessionKnown`, `showToast` | `push`, `refreshPush`, `pushAsk`, `pushBusy`, `maybeAskPush`, `snoozePushAsk`, `turnOnPush`, `turnOffPush`, `pushOpen`, `setPushOpen` |
| `lib/usePolicyPrompt.js` (2026-12-26) | the notice asking an account to accept the current Terms and Privacy Policy: the read, whether it shows, accepting, and the height it reserves at the foot of every screen | `uid`, `save`, `setLegal` | `needsPolicy`, `acceptedVersion`, `policyBusy`, `acceptPolicy`, `policyH`, `setPolicyH` |
| `lib/useFriends.js` (2026-12-26) | friends and friend requests: the four lists, the read of your rows and the effect that fills the lists from it, and send / take back / accept / decline | `uid`, `blocked`, `maybeAskPush`, `showToast`, `save` | `connections`, `friendReqIn`, `friendReqOut`, `reqNotes` and their setters, `myConnQ`, `connectionsUnavailable`, `_connRow`, `_friendExtra`, `friendState`, `acceptReq`, `declineReq`, `sendReq`, `withdrawReq` |
| `lib/useGroupFeeds.js` (2026-12-26) | the READ half of groups: every group's posts and events as the screens read them (rows from the database laid over the local ones) | `uid`, `createdGroups`, `openGroupId`, `groupPosts`, `events` | `_dbGroupIds`, `groupFeedQ`, `openGroupFeedQ`, `groupEventsQ`, `groupPostsAll`, `eventsAll`, `_openFeedOn` |
| `lib/useGroupDiscover.js` (2026-12-26) | finding a group to join: Discover's filters, Near you, the list it draws (from the database, or worked out here for a guest) and Recommended for you | `uid`, `tab`, `groupsTab`, `createdGroups`, `joinedGroups`, `groupVis`, `groupLastPost`, `groupMemberCount`, `myZipQ`, `myAreasQ`, `dbStatesQ` | the four filters and their setters, `groupNearYou`, `groupNearEff`, `groupNearMi`, `groupDiscoverQ`, `groupRecQ`, `groupDiscover`, `groupDiscoverUnavailable`, `groupRecommended`, and what the cards ask of them |
| `lib/useCrewDays.js` (2026-12-26) | how a crew settles on a day. Handlers only, no state: the crews stay in `App` | `uid`, `crews`, `setCrews`, `updateCrew`, `maybeAskPush`, `showToast`, `save` | `meAgreeDates`, `meRankDate`, `crewSetDate`, `crewProposeDay`, `crewUnproposeDay`, `crewForceDate` |
| `lib/useCrewMembers.js` (2026-12-26) | who is in a crew: invites, requests to join, the vote to remove, handing over, leaving, disbanding. Handlers only, no state | `uid`, `crews`, `setCrews`, `connections`, `dbJoinReqs`, `myCrewsQ`, `crewMeOrganizer`, `dropCrewNotifState`, `sendCrewMsg`, `showToast`, `save` | `crewAddMember`, `crewInviteMany`, `crewWithdrawInvite`, `acceptJoin`, `declineJoin`, `crewMakeOrganizer`, `crewRemoveMember`, `disbandCrew`, `leaveCrew`, `isRealUser` |
| `lib/useCrewUpdates.js` (2026-12-26) | what a crew shares (size, meeting spot, dates, float plan, note, itinerary, gear), through one writer; the per-crew queue gear writes go through | `uid`, `crews`, `setCrews`, `myCrewsQ`, `gearInFlight`, `setCrewGearSync`, `sendCrewMsg`, `showToast`, `save` | `updateCrew`, `shareItinToCrew` |
| `lib/useGroupMembership.js` (2026-12-26) | getting into a group and out of one, and the words on the one button that does it. Handlers only, no state | `uid`, `joinedGroups`, `pendingGroups`, their setters, `setGroupMembers`, `setGroupMods`, `groupVis`, `groupReqsAll`, `setJoinAsk`, `myGroupsQ`, `myGroupInvitesQ`, `showToast`, `save` | `groupJoinTap`, `groupJoinBtnLabel`, `sendGroupJoinRequest`, `withdrawGroupReq`, `joinGroupAgreeing`, `answerGroupInvite`, `acceptInviteAgreeing`, `declineGroupInvite` |
| `lib/useGroupPageState.js` (2026-12-26) | what the open group's page remembers while another screen covers it: the post being written per group, the one being edited, open comments, the sort, closed notes | `uid` | one object, handed whole to `GroupPage` as `pageState` |
| `lib/useCrewJoinRequest.js` (2026-12-26) | asking to join a crew, and taking it back | `uid`, `requestedCrewIds`, `setCrewJoinReqs`, `setCrews`, `setLoginOpen`, `maybeAskPush`, `showToast`, `save` | `reqJoin`, `withdrawJoin` |
| `lib/useStartCrew.js` (2026-12-26) | starting a crew for a climb or a day at an area: the card, the stored crew, the invites, your *I can make it* | `uid`, `routeById`, `setCrews`, `isRealUser`, `maybeAskPush`, `showCrew`, `showToast`, `save` | `formCrew` |
| `lib/useChatLoading.js` (2026-12-26) | the chats you have, the page of the one you open, earlier pages, new messages as they arrive, unread counts | `uid`, `crews`, the open chat (`chatWith`, `chatCrew`, `openCrewDbId`), `msgs`, `crewMsgs` and their setters, the unread setters, `clearedBefore`, `showToast` | `crewMsgMore`, `dmMore`, `msgPaging`, `loadMoreCrewMsgs`, `loadMoreDMs`, `dmThreadsLoaded`, `dmThreadsUnavailable`, `crewUnreadUnavailable` |
| `lib/useChatSending.js` (2026-12-26) | sending a message, photo or video, to a climber or a crew | `uid`, `crews`, `setMsgs`, `setCrewMsgs`, `maybeAskPush`, `save` | `sendMsg`, `sendCrewMsg` |
| `lib/useRouteRatings.js` (2026-12-26) | for the climb that is open: your stars, the difficulty breakdown and the hazard votes; each one's read, its local copy and its handler | `uid`, `selRoute`, `showToast`, `save`, `setLoginOpen` | `myStars`, `diffRatings`, `hzVotes`, `diffMe`, `diffQ`, `rateRoute`, `rateDifficulty`, `voteHazard` |

**Choose the next one by measurement, not by name.** `npm run measure:app-seams -- --seed <state names, comma-separated>
--shared showToast,save,uid` prints the cluster around those names: what it would be handed, what the rest of `App`
reads from it, and its *border*, the handlers that read the cluster **and** other state. A border of a handful is a
clean slice. Measured 2026-12-26: push permission (6), the policy prompt (6), comments
(9), itineraries (3), ratings and hazard votes were clean, and all moved that day; friends (43), groups (37) and crews (69) are not, because their handlers each
reach into three or four other domains. Those need their borders cut down first (a handler that touches crews, chat
and notifications is three handlers), which is a decision per handler, not a mechanical move.

**Two ways into a tangled area, both used on 2026-12-26.** (1) *Take the part that is closed.* Friends as a whole
had a border of 43, but most of that is other code READING the friends list. The lists, the read that fills them
and the four request handlers read only `blocked` and the push prompt, so they moved as `lib/useFriends.js`; what
writes the lists from outside (blocking someone, signing out, the Friends sheet) is handed the setters. (2) *Take
the read half.* Groups' handlers are still tangled, but turning the database rows into the posts and events the
screens draw is pure: it moved as `lib/useGroupFeeds.js`, and the handlers in `App` are unchanged. A read-half hook
returns no handlers and is handed the local state it lays the rows over. (3) *Take one job's handlers and leave the
state.* 67 things read or write `crews`, so the list stays in `App`, but the six handlers behind the days on a crew card
share one subject and one shape: they are `lib/useCrewDays.js`, handed `crews` and `setCrews`. `lib/useCrewMembers.js`
is the second, `lib/useCrewUpdates.js` (shared fields and gear) the third, and `lib/useGroupMembership.js` does the same
for groups; `lib/useCrewJoinRequest.js` and `lib/useChatSending.js` finish the set. Starting a crew is
`lib/useStartCrew.js`: which screens close around the new card stays in `App`, as its `showCrew`. Filling the
screens from the reads (same day): chats are `lib/useChatLoading.js`, whole; crews are two pure files, `lib/crewFromRow.js`
(a stored row into a crew) and `lib/mergeStoredCrews.js` (a fresh read over the crews on screen), called from one short
effect in `App`. The open climb with climbers' approved edits laid over it is `lib/routeWithEdits.js`, pure; which fields an
edit may change, and what each becomes, is `lib/routeEditFields.js`, three tables the guards import rather than parse. The
last big calculations written inline are pure files too: the notifications list and its count (`lib/alertsList.js`, handed one `open` object of
the places a tap can go), Your next climb (`lib/nextClimb.js`) and what Get started knows (`lib/crewAsk.js`, `lib/partnerAsk.js`). Filling the groups stays in `App`: it is three
short lines, one per list it sets.

**The group page and the event page are components (2026-12-26)**, not hooks: `src/components/GroupPage.tsx` and
`src/components/GroupEventPage.tsx`, with the sheets they open. Their handlers went along, as `lib/useGroupPostActions.js`
and `lib/useGroupEventActions.js`, which the page calls, not `App`. Four things that move decided:

- **What must survive the page being covered is a hook in `App`** (`lib/useGroupPageState.js`): a group closes when a chat or a
  profile opens over it, and a half-written post has to be there on the way back. What may be forgotten (the search box
  of a share sheet, the answers typed into a join request) is `useState` inside the sheet.
- **The flag that opens a sheet stays in `App`** (`postMenuFor`, `sharePostFor`, `joinAsk`): Back closes it from there, and
  `scripts/lib/overlay-scaffold.mjs` finds every pop-up by its `useState` in `ClimbMatch.jsx`.
- **`App` looks the record up, the component draws it.** `{openEvent&&(()=>{…return ev?<GroupEventPage ev={ev} …/>:null;})()}`: no
  component returns null because an id matched nothing.
- **Handlers used together travel together**: the eight comment handlers are one prop, `thread` (`groupThread` in `App`).

The Create a group form (`GroupFormSheet.tsx`), the Menu (`AppMenu.tsx`), the prompt after saving a climb
(`CrewInvitePrompt.tsx`) and sending a list to friends (`ListShareSheet.tsx`) left the same day by the same four rules.

**Prove a move by comparing the parsed code**, not by eye: `npm run check:same-code -- <old ClimbMatch.jsx> <new file>
<name,name>` prints *same* for each function whose code is identical once formatting and comments are ignored, and
where it differs otherwise. Get the old file with `git show origin/main:ClimbMatch.jsx`.

**The rules a move follows** (each was learned on the first one):

- **Call the hook above the first line that reads its result while `App` renders**, and below everything it is
  handed. A dependency list (`[uid, setAccountPins]`) is read at render time, so an effect far above the call
  counts. The tool prints that line. `session`, `uid`, `showToast` and `save` are declared together near the top of
  `App` for this (above `dbOnlyRouteIds`, the first reader of a hook's result): every hook is handed them.
- **A handler declared far below the call is handed in wrapped**, not moved: `addToObjectives:function(rid){toggleWish(rid);}`.
  The wrapper only runs on a tap, long after `App` has finished the render that declares `toggleWish`.
- **A setter the hook returns goes in the dependency list of any `App` effect that calls it** (`setLocalComments`,
  `setPushOpen`). It is the same function every render, so the effect does not run more often; lint cannot know that
  across a file.
- **A function the hook returns for an effect to call is wrapped in `useCallback`**, or lint (rightly) wants it in
  the effect's dependency list and the effect then runs on every render.
- **Register the file in `MOVED["ClimbMatch.jsx"]`** (`scripts/lib/guard-sources.mjs`): one `export default
  function`, every import on one line. The guards then still read it as `App`'s text.
- **Compare every text-reading guard before and after**, not only pass or fail: a guard that reads `ClimbMatch.jsx`
  raw keeps passing while it reads none of the moved code. Two did on the first move (`check:save-helper` counted
  two fewer hand-written failure messages; `check:offline-claims` matched a toast by its exact spacing).
- **Run `npm run check:refs` after the move.** Lint does not flag a name that is no longer defined: `policyH` was
  still read by the phone tab bar 1,500 lines below the code that moved, lint and the type-check both passed, and
  the app would have blanked. `check:refs` caught it. Three more guards matched the moved code by its exact spacing
  or by file (`check:bottom-panels`, `check:area-surfaces`, `check:save-helper`); the before-and-after comparison
  above is what finds those.
- **Run `npm run check:injection-anchors` too.** The planted-bug suites plant their bugs by exact text; a case whose
  text moved proves nothing until it is repointed at the hook (`scripts/oneoff/inject-area-surface-cases.mjs` was).
  `grep -rn "<a line of the moved code>" scripts/` finds a guard that asserts the old text outright
  (`check:topo-outage-copy` did).
- **The hook file is written to be read**: one statement per line, a comment saying why, not the dense one-line
  style of the three app files. The strings a climber sees stay byte for byte the same.

## Prop drilling: measured, and where it is

Method: parse every component in `ClimbMatch.jsx`, `ClimbMatchCore.jsx`, `RouteDetail.jsx`,
`EnrichmentPanels.jsx` and `lib/*.jsx` with `@babel/parser`, take each destructured prop, and
flag one the component **only forwards** to a child component, never reads itself. Follow those
forwards to get the depth of each chain.

- 237 components take destructured props; **27 forward one they never read**, 83 such props in all.
- **13 chains run two or more pass-through layers; the deepest is three.**
- The calls from `App` are **wide, not deep**: `RouteDetail` takes 63 props, `CrewCard` 36,
  `FullProfile` 34. Each is read by the component it is passed to, and width is not drilling.

The one real drilling cluster is the Climbs tab browser:

```
App → DbAreaBrowser → AreaPage → DbSuggestedClimbs / RouteRow
      onOpenRoute, wishlist, profile, completedIds, rankSuggested, discSlots, uDistMi
```

`DbAreaBrowser` and `AreaPage` (`lib/DbAreaBrowser.jsx`) carried these seven props for their
grandchildren. The rest were single-hop forwards of a callback group: the six `onComment*`
handlers through `RouteDetail` and `TripReport` to `Comments`. Both were fixed in proportion,
without an app-wide store:

- **`ClimberCtx`**, a context local to `lib/DbAreaBrowser.jsx`. `DbAreaBrowser` provides
  `{ wishlist, profile, completedIds, rankSuggested, discSlots, slotQuery, stated }`; `DbSuggestedClimbs` and
  `ObjectivesPanel` read it with `useContext`. `AreaPage` no longer carries five props it never
  read. `onOpenRoute` and `uDistMi` stay props: `AreaPage` itself hands them to five children.
- **`commentApi`**, one object prop `{ onAdd, onEdit, onDelete, onLike, onReply }` (plus
  `onReact` for trip reports) built at `App`'s two call sites and handed to `RouteDetail` and
  `TripReport`, which spread it onto `Comments` / `RouteBreakdown`. `Comments` keeps its own
  separate `onAdd`/`onEdit`/… props, because groups and other screens render it directly.

A new value for those panels goes into `ClimberCtx`; a new comment action goes into `commentApi`.

## The React contexts that exist

| Context | Scope | Value | Why a context |
|---|---|---|---|
| `AuthContext` (`src/AuthContext.tsx`) | the whole app (`main.jsx`) | `{ session, user, loading, login, logout }` | the session is read by screens in five files; one listener instead of one per caller |
| `ConfidenceCtx` (`lib/confidence.jsx`) | `App` provides it around `RouteDetail` only | `{ levels, routeId, onFlag }` | the section headings (`SL` in core) are drawn by many components; null off the route page |
| `ClimberCtx` (`lib/DbAreaBrowser.jsx`) | the Climbs area browser | `{ wishlist, profile, completedIds, rankSuggested, discSlots, slotQuery, stated }` | the one measured drilling cluster, above |

`usePasswordRecovery()` (`lib/auth.js`) keeps a listener of its own on purpose: it waits for the
`PASSWORD_RECOVERY` event, which can fire before React mounts, and latches it at import time.

## What a phone downloads first, and what waits for a tap

The **main chunk** is the one file every climber downloads and parses before the first screen draws:
`App` itself, `ClimbMatchCore.jsx`, the data layer and Home. Everything else is a chunk of its own,
declared in ONE place, `lib/lazyScreens.js`:

| What | How it loads |
|---|---|
| The route page, Find, Ranks, crew cards, the add and log forms, legal pages, the fire map | `lazy()` with a skeleton or scrim at the render site; downloaded on first open |
| The tabs that are not Home (Logbook, Profile, Groups, Crews lists), Resume, Settings › Privacy | `suspended()`: its own empty `Suspense`; downloaded while the browser is idle after first paint |
| 33 pop-ups and sheets that open only on a tap (the other Settings sheets, an open group's tabs, the log, vouch, report and invite sheets, another climber's profile) | `suspended()`; downloaded four at a time after the tabs, skipped when the browser asks to save data |

Measured 2026-12-26: moving those 33 out took the main chunk from 1,822 KB to 1,468 KB (560 to 467 KB
compressed). It had grown from 1,555 KB in six weeks because a new sheet was added to `App` with a
plain `import`, which puts it in the main chunk whether or not a first screen draws it.

- **Text only a pop-up shows travels with the pop-up.** The 49 skill cards (`lib/skillGuides.js`, 78 KB) were in
  the main chunk because the skill's name on a profile imported them to ask one thing, *does this skill have a
  card?* That question now has its own few bytes (`lib/skillGuideKeys.js`, held equal to the cards by
  `check:skill-guides`), and the cards arrive with `SkillGuideSheet`, the 34th pop-up on the list above. A new
  table of prose follows the same split: the small answer the first screen needs, apart from the text.
- **A pop-up, sheet or screen `App` opens on a tap goes in `lib/lazyScreens.js`**, not in a plain
  import at the top of `ClimbMatch.jsx`. Leave it eager only if `App` hands it a ref it uses in the
  same pass that opens it (the two chat screens: the scroll to the newest message), or reads a
  constant from its file.
- **The build fails when the main chunk passes its budget** (`scripts/lib/vite-entry-budget.mjs`,
  wired in `vite.config.js`), and prints the size on every build. Raise the number only for code the
  first screen needs.
- **A `suspended()` screen draws in the same pass as the tap once its chunk has arrived.** The
  loader remembers the component, so there is no empty `Suspense` frame on first open; which path
  a mount takes is fixed for that mount, so a screen is never remounted mid-use.

## Why there is no global client store

- **The shared data already has one.** Moving server state out of react-query into Context or
  Zustand would duplicate the cache and lose `invalidateQueries`, which `check:write-readers`
  relies on.
- **The UI state has one reader each.** A store saves nothing for state read in one place.
- **The cost is the whole app.** Migrating 248 hooks rewrites most of `App`'s render tree, and
  the guards that parse `App`'s source (`npm run lint`, `check:dead-props`, `check:refs`, and
  others) along with it. Nobody using the app would see a difference.
- **A context re-renders every consumer on every change of its value.** Today an `App` render
  already re-renders its subtree, so a store would not make anything faster.
- **Auth is the exception, and it is small.** The session is one value with many readers and one
  writer (Supabase), and it is not database data react-query caches, so it got the app's one
  app-wide context (#2811); its readers moved onto it on 2026-10-29.
- **A local context is the ceiling.** When a cluster of values drills through components that
  never read them, give that subtree its own context, as `ClimberCtx` does, rather than promoting
  the values to an app-wide store.
