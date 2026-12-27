# Groups

`tab==="groups"` in `ClimbMatch.jsx`, opened from the Menu's Groups tile (NAV marks it `bar:false`). Its job (owner,
2026-12-02 redesign): **a standing local climbing community that meets up** — events are the heart of it, the Discussion
supports them, and *Form a crew* turns a group into a trip. Three views under `groupsTab`: **Your groups** (where a
visit lands) · **Events** · **Discover**; *Your posts* and *Saved posts* (`"posts"` / `"saved"`) open from the foot of
Your groups. A group opens as the `openGroupId` overlay over it, with four tabs: Events · Discussion · Members · About
for a member, About · Discussion · Events · Members for anyone else. There is **no Media tab**
(owner 2026-11-23: a photo someone posts already shows in the Discussion).

## 1. What it does today
- **The page top wears Home’s look** (owner picked look B of the Groups more-branding mock-up, 2026-12-26): on a phone the contour band (`HOME_GLOW`) sits behind the figures, *+ Create group* and the three-word switch. The figures (`PageFigures`) are your groups and the next event you said yes to; they stand where *Communities with their own events and members.* used to. A groups read that is loading or failed draws a dash, never a 0; the next event is left out when there is none or the events could not be read. The website shows the figures without the band. `check:ui`’s Groups landmark is the figure’s label now.
- **An open group’s tabs are the app’s word switch** (2026-12-26, the more-branding pass): *Events · Discussion · Members · About* are orange-underlined words in the display face (`VIEW_TAB`, `data-cm-group-tabs`), as on Profile and Ranks, not small blue tabs; the size follows the phone’s width so four words share the row.
- **A member's day, audited** (owner note "Audit and review groups", 2026-12-25). The moderator, joiner, settings and create
  passes had not covered posting, slow reads or repeating events:
  - **A draft belongs to its group** (`groupDrafts`, keyed by group id). One app-wide draft, with its photos and topic, used to
    follow you into the next group you opened. A post on its way reads *Posting…*; one that fails goes back into the box of
    the group it was written for, ahead of anything typed since. A failed edit reopens with your words.
  - **A read still on its way says *Loading…***, never *No posts yet*, *No events scheduled yet* or *You haven’t joined a
    group yet* (`feedPending`, `eventsPending`, `groupsPending`).
  - **The tab a member lands on is settled once**, when the events are read. It was worked out on every draw, so an event
    somebody added moved you off the tab you were typing in.
  - **Create event takes one tap** (*Creating…*), and a host's RSVP that fails no longer reads as a failed event, which
    invited a duplicate. *Add N more* on a series keeps its catalog place.
  - **Event cards name the catalog place** beside the meeting spot, and say *Waitlisted* when you are; the shared message
    names the place too. A time typed "7am" sorts as 7:00.
  - **Big calendars and feeds**: `useGroupEventsFor` keeps the newest 500 dates (it kept the oldest, so upcoming ones would
    have dropped out first), and once the shared feed is full (`GROUP_FEED_MAX`) the open group gets its own read.
  - *Last post … ago* counts in your own days, not UTC's.
  - Names of who is going stay the host's only (owner, Step 6); the line under them now says the group sees a few photos.
  - Probe: `walk-group-as-moderator-and-joiner.mjs --member`.
- **An invited climber can accept on the group's own page** (Requests audit, 2026-12-25): its button reads *✓ Accept invite*
  (`groupInviteFor`), and answers the invite, rules first when the group has them. It read *Invite only* on a private group,
  and on an open one *Join* tried to write a second row beside the invite and failed. Requests answers through the same two
  functions.
- **A moderator can do every part of the job, and the people they act on are told** (owner note 2026-12-24; migration
  0679). From testing a group as its moderator and as somebody joining:
  - The owner and moderators can **cancel any event** that is not over, and a series' later dates, not only the host
    (`evMod` in App). The confirm says when you are not the host. Editing and adding dates stay the host's.
  - They can **remove a comment under an event** (`remove_group_comment` now knows `ge_` threads as well as `gp_`).
  - **Nobody sees or closes a report about themselves** (RLS on `group_reports`). When the person reported is the only
    one running the group, the report sheet says so and sends it to ClimbMatch instead (`othersRun`).
  - **An approved request is announced**: a `group_approved` notice in the bell that opens the group.
  - **A cancelled event is announced** to its host (if somebody else cancelled it), everyone going and the waitlist: a
    `group_event_cancelled` notice with its day. A series cancelled together is one notice with the number of dates.
    Bell only, no phone push. Deleting a whole group sends none.
  - **A shared link to a public group opens for someone who is not in it** (`groupLinkQ`, read by id), on About with
    Join. Since 0487 it had told them the group *isn’t available*.
  - **What a tap changed lasts only until the server answers.** `groupMembers`, `groupMods` and `groupVis` are cleared by
    each `useMyGroups` read; they used to last the session, so a removed member who came back never reappeared.
  - A reported post reads *already been removed* only when the feed was fully read (`GROUP_FEED_MAX`), a ban list that
    fails to load says so, and a request another manager already answered says that and clears.
  - Probes: `scripts/oneoff/verify-group-moderator-0679.mjs` (rules), `walk-group-as-moderator-and-joiner.mjs` (screens; `--owner` walks
    settings, + Mod, decline with a message, ban and lift, invite and accept, and handing the group over; `--settings` every other field of the settings form; `--upload` a photo
    still uploading). **Save waits for a photo that is uploading, and a form closed first drops it** (2026-12-25): the
    finished upload used to write into the closed form and crash the app.
- **The day-before reminder says what the forecast holds** (owner 2026-12-09, Groups redesign follow-up). The soonest event you're
  going to today or tomorrow that has a catalog place adds that day's forecast word to its *You're going* bell row (*· Rain
  likely*), from the same read the event sheet shows (`useEventDayForecast`; `_remWxEv` in App). One event per day carries it
  (a hook cannot loop); a failed or empty read adds nothing. Reporting a public event from outside its group was left out on
  purpose: an outsider sees only its title in a list, and titles are screened on save (0265's `group_events_screen_floor` and
  `group_events_screen_after`, both live), which hold or remove a flagged event and so take it off that list; the group itself
  can still be reported.
- **Leaving a group gives up its event RSVPs** (owner 2026-12-09; migration 0651). When an active membership ends -- the
  climber leaves, is removed or is banned (`ban_group_member` deletes the row) -- `group_member_left_drop_rsvps` deletes
  their RSVPs, going or waitlisted, to the group's events still ahead, unless they were invited to that event; a freed
  going seat goes to the first on the waitlist through 0621's trigger. RSVPs to past events stay as the record of who went.
- **A full event takes a waitlist** (owner 2026-12-02, Groups redesign part 3; migration 0621). An RSVP to a capped
  event that is full is no longer refused: the database files it as `group_event_rsvps.status = 'waitlist'` (it decides,
  never the app; `guard_group_event_capacity` counts *going* under the event's row lock), and the sheet's button reads
  *Join the waitlist*, then *#N on the waitlist · Leave*; the count line adds *· N on the waitlist*, and the toast says
  which one you got (`rsvpGroupEvent` returns the status). When someone going withdraws, or the host raises or removes
  the cap, `group_event_fill_from_waitlist` moves the earliest waiting in (by when they asked) and stamps
  `promoted_at`; the bell then says *A spot opened — you're going to …* for a fortnight while the event is ahead
  (`_eventWaitNotifs`). Lowering a cap moves nobody out. *Form a crew from who's going* and every going count read
  going only. Who is going, and who waits, stay readable only by members and invitees.
- **Every event has its own thread** (0621). The sheet's *About this event* is ordinary comments on target
  `ge_<event id>` (as a post's are `gp_<post id>`), so it has the comments' replies, reactions, moderation and reports;
  `comment_target_readable` lets whoever can read the event (members and invitees) read and post. From the day before
  an event you're going to, each new message in its thread from someone else is a bell row (`geCommentTargets` reads
  those threads); the group's *off* level silences it.
- **An event can be at a place the app knows** (owner 2026-12-02, Groups redesign part 2; migration 0570). The event form
  asks **Where** (`GroupPlaceSearch`: any crag, peak or area in the catalog, stored as `group_events.area_id`) above
  **Meeting spot**, the free-text `location` it always had; leaving Where empty is for a gym night or a slideshow. With a
  place, the event sheet shows *At <place> ›* (`GroupEventPlace`; it opens the place's page) and, once the date is
  within six days, the forecast for that day there (`useEventDayForecast` in `lib/eventForecast.js`): *Snow likely*,
  *Rain likely*, *Showers possible* or *Looks dry*, with the highest chance of rain over that date's daylight hours in the
  place's own time zone, read from the crag forecast the route page uses. A failed read says it could not load; it is
  never read as dry. No temperature is shown. Editing an event, or a series' later events, keeps or changes its place.
- **A public group's events can be found by anyone signed in** (0570, 0656; owner 2026-12-02, Meetup's rule), through
  ONE read: `upcoming_group_events_in_area(aid)`, a security definer that answers a signed-in caller only and returns the
  title, date, time, place and group name, never the host, the meeting spot or the description, and leaves out a group
  that banned the caller. The `group_events` table stays members-and-invitees (0230): 0570 had opened whole rows of
  public groups' events, which handed outsiders the host's id although 0318 keeps every roster for members, and let a
  climber with a pending join request load events they could not RSVP to; 0656 closed it. **Who is going is never
  shown** to an outsider, and RSVPing still needs a member. The read lists the events still ahead at an area or anywhere
  under it, public groups only, soonest first; `GroupEventsHere` draws them
  as *Upcoming group events here* on a crag or area page's partners card (`PartnersHereCard`) and in Partners › Find
  when you search by a place (`PartnerSearch`), and draws nothing when there are none. A tap (`openGroupEvent` in App)
  opens the event for a member, and the group's page with *Join … to RSVP and see who's going* for anyone else.
- **Form a crew from who's going** (owner 2026-12-02): on the event sheet, for someone going, before the day is over, once
  anyone else is going. `GroupCrewPicker` (its `event` mode) lists only who is going, all ticked (you and anyone you
  blocked left out, 11 at most); with a place it offers *Start a crew at <place> · <day>*, which opens the Start a crew
  sheet with the place, the day, the people and the group's privacy filled in. A place-less event goes through *Crag
  session at an area…* with the day filled in. Members › *Form a crew from this group* stays for a trip not tied to an event.
- **Three views, not five** (owner 2026-12-02, Groups redesign). *For you* repeated *Your groups*, and *Your activity*'s
  three lists each belonged somewhere else. **Your groups** now leads with *Your next event* (the soonest upcoming event
  you said you're going to, with *All events ›*), then pending requests and group invites, *All your groups* (a row each,
  with unread and next-meet lines; a search box once you are in more than five), *Recent posts from your groups*,
  *Recommended for you* only while you are in fewer than three groups, and two rows at the foot: *Your posts · N* and
  *Saved posts · N*, each its own view with *‹ Your groups*. **Events** has an *All · Going* switch; Going is what
  *Events you're going to* used to list. The toast after saving a post says where it is: *Groups › Your groups › Saved posts*.
- **Where a group opens** (owner 2026-12-02; it was About for everyone from 2026-11-13). Someone not in the group opens on
  **About**. A member opens on **Events** when the group has an upcoming event (`nextMeetup`), and on **Discussion** when
  it has none, so they never land on an empty list; their tab order is Events · Discussion · Members · About. A link to a
  post or an event sets its own tab first (`groupPageTab`).
- **Discover opens on groups near you** (owner 2026-12-02). With a zip on file (`useMyZip`), and no search, state or picked
  place, Discover lists the groups within 100 mi of it, nearest first (`groupNearYou`, `groupNearEff` in App), titled
  *Climbing groups near you*, under a *Groups near you · within N mi* card; when fewer than 5 are that close it reaches
  250 mi and says so. *Every place* turns it off for the visit and *Show groups near you ›* brings it back. The zip is only
  where the search starts: each group's distance is measured from its own public point, as `partners_near` keeps it, so
  nobody learns your zip. Signed in with no zip: *Add your zip to see groups near you ›* opens Edit profile at the zip. A
  guest keeps Recommended. Within the radius the order is plain nearest-first (`discover_groups`' existing near sort).
- **Group events in the bell** (owner 2026-12-02; `_eventReminders` in `ClimbMatch.jsx`). Tell once, then remind only who
  said yes: one **New event** row when someone else posts an event in a group you're in, while it is ahead and for 14 days
  after it was posted (`group_events.created_at`), ONE row for a whole series at its first date to come ("and N more
  dates"); **You're going** only for an event you RSVP'd to, the day before and the day of; and, for a series' host, *The
  last event in your series is in N days* from ten days out, so it can be extended. The rolling ten-day *Upcoming* rows
  for every event in every group are gone. A group's *Event notifications* switch (About; it was *Event reminders*) set to
  Off silences all three. In the app only: group events are not in the push plan's first events.
- **The Discussion draws 10 posts at a time** (`GROUP_POSTS_PAGE` in `GroupDiscussionTab`; owner note 2026-11-26,
  "the screen freezes when I click on groups that I have joined"). Pinned posts always show; under the rest,
  *Show more posts (N more)* adds the next 10. Before, every post was drawn at once: at 150 posts the tab built ~5,000
  elements and 729 buttons in one go and held the screen 1.6 + 1.3 s; now 662 elements and one 343 ms task
  (`scripts/oneoff/probe-group-open-freeze.mjs`, which signs in a fixture member of a filled group, opens it over and
  over and times every tap, on a phone or `--desktop`). A shared post link past the first page still lands: the page
  grows to include that post (`focusPostId`) and keeps it. No permanent freeze could be made to happen on any path
  (phone and desktop at 1280-1920 wide, guest and signed in, the nav strip, the page lock), so a stall of 2 s or more
  is now written to `app_errors` (`lib/errorReport.js`) for the next time.
- **Who may change what.** Only a group's **managers** (the owner and its moderators) can change its settings,
  including **public / private**. The *Make private / Make public* switch and the *Edit group* button render only
  for a manager (`isMod`, which also requires an active membership), and the server refuses anyone else:
  `groups update by manager` (0090) admits `is_group_manager()` only, and `setGroupVisibility` /
  `updateGroupSettings` report a zero-row update as a refusal rather than a success. Deleting a group is the
  owner's alone.
- **Event cards** (`groupEventRow` in `ClimbMatch.jsx`; competitor review batch A, item 7, owner 2026-11-04, Meetup's pattern): under the title, the first four faces of who is going (`_groupPerson`, so a real member's photo shows) with *N going*; a capped event wears an amber *N spots left* badge in that same line, beside *N going* (it hung off the card's top edge until 2026-11-23 and read as cut off), and says *Full* at none; the row's name for a screen reader carries both. **A past event takes no RSVP, invite or share** (owner 2026-11-23): from the day after its date (`daysUntil` < 0) the open-event sheet says *This event has ended* (*· you went* if you had RSVP'd) in place of the RSVP button, and drops *+ Invite* and *Share this event*; the invite sheet refuses to open on one. Since 0506 the database refuses them too, a day later (below).
- **+ Create event leads the Events tab** (owner 2026-11-23): a wide, centred button above *Upcoming events*, for whoever the group's event policy lets create. The Discover view's title names the place once one is picked: *Climbing groups near Index*.
- **Who may host events** is the group's own setting, *Who can create events?* — *Any member* or *Moderators only*
  (`groups.event_policy`), enforced by the `group events created per the group's event policy` insert policy (0230).
  **New groups default to Moderators only** (2026-10-16), as Meetup (organizer team), Strava clubs (admins) and
  Facebook groups (admins, members only if allowed) do; an organizer can open it to every member. Older groups keep
  the value they stored (a null still reads as Any member, on the screen and in the policy). A member of a
  moderators-only group sees a line saying so where *+ Create event* would be.
- **Discover — search.** One box matches every word typed against a group's name, disciplines, typed location, its
  **state or province in both spellings** ("Washington" and "WA" both find "Seattle, WA"), and its About text.
  Signed in, the match runs in the database against `groups.search_text` (0487), which holds those fields in
  `search_norm`'s spelling-forgiving form, so "mount baker" finds "Mt Baker Alpine Club"; a guest's list of example
  groups is matched in the browser by the same rule (`searchMatches`, `lib/search.js`).
- **Discover — explore by state.** One dropdown under *Explore by discipline*, nothing else: the scrolling row of state
  chips above it was removed on 2026-12-24 (owner: it "shows random states … we don't need that since we have a dropdown
  below"). Do not bring the row back. The dropdown reads *Every state*, then three sections, each state with its count:
  - *Your states*: your **home** state, then the states of the areas you listed yourself at for partners
    (`partner_areas`, 0300), then **every state you downloaded** (`groupMyStates`: the account's pins AND this device's
    downloads), listed even at 0 groups (owner 2026-11-23 and 2026-11-26).
  - *Other states with groups*, alphabetical. *Other* at its end lists the groups that picked no catalog area and whose
    typed place names no state (since 0516 the form no longer saves a group that way).
  - *Every other state*: **every other US state** at 0 (`US_STATES`; owner 2026-11-23, to find groups outside your home
    state).

  A pick filters the list to that whole state and combines with the search box. A town is found by the search box and a
  distance by *Near a place*. Results show 20 at a time with *Show more groups*, reset whenever a filter changes. Signed
  in, each 20 is its own read (`discover_groups`, 0487) and the heading's count is the database's total; the state
  counts come from `discover_group_facets`.
- **Discover — explore by discipline.** One chip per discipline, whatever capitals a group typed it with ("alpine"
  and "Alpine" are one chip, named as most groups spell it; `useDiscoverGroupFacets`). A chip fills the search box.
- **Discover — sorts.** *Recommended* (or *Nearest* with a place picked), *Most active* (the most recent post that
  is still up, newest first) and *Most members*. All three are ordered in the database, over every group the filters
  match, not over the page on screen. A non-member is shown the order only, never a post or when it was made.
- Closing a group forgets the tab it was left on.
- **Its own avatar and cover photo** (owner 2026-11-18, 0454). The group form's *Photos* section (`GroupPhotoFields`)
  takes an avatar and a cover. Picking a file uploads it at once (`uploadGroupPhoto`: the camera's location stripped,
  scaled to screen size, the uploader's `{uid}/` prefix in `topo-photos`) and the group row takes the address when the
  form is saved, so cancelling keeps the old picture; *Remove* goes back to the drawn one. The avatar replaces the
  initial in `groupMark` (every list row, Requests, the group's page beside its name); the cover replaces the colour
  band in `groupBand` (Discover's cards) and is a 150px banner at the top of the group's page. Only a manager can
  change them (0090's update policy); `groups_avatar_url_ours` / `groups_cover_url_ours` refuse any address outside the
  bucket, so a group's picture cannot be aimed at an outside server. A guest's pick is a preview on the device only,
  as the guest profile photo is.
- **Make it yours** (owner 2026-11-23, "do all", 0506). The group form's section after *Photos* (`GroupCustomizeFields`)
  sets five more things, all optional and saved with the form: a **colour** (`groups.accent`, one of `GROUP_ACCENTS` or
  *Auto*, which stores no colour, at creation as on an edit; it tints `groupBand`, the initial in `groupMark`, and a strip above the name when there is no cover; the
  database holds it to `#rrggbb` since it reaches a style), an **announcement** (≤300, an amber banner under the
  group's name for anyone who opens it), a **welcome message** (≤600, at the top of Discussion for a member until they
  close it, for the session: `grpWelcomeHidden`), up to 4 **links** (`{label, url}`, https only; `cleanGroupLinks` in
  `lib/groupRules.js` adds a missing `https://` and refuses `http://`, as `group_links_valid()` does; listed on About
  and opened in a new tab with no opener), and **what to call moderators** (≤24, `mod_title`, in place of MOD and
  Moderator on Members, its badge capped at 120px). The new text is screened with the group's name and About text
  (`screening_text`'s `group` line), each link's address with its label since 0509, because About prints both; the
  model screen (`supabase/functions/screen-content`) reads the same fields for a group. A link's scheme is lowercased
  before saving (the database's test is case-sensitive), and `club.org:8080` is a host and port, not a scheme. The
  welcome message is shown only to members, but it is a column of the group row, so anyone who can read a public
  group can read it: it is not a place for anything private. Only a manager can change them (0090's update policy).
- **The database refuses a late RSVP or invite** (0506, `guard_group_event_not_past`): for an event dated before the UTC
  date minus one, a day more lenient than the app, so it never refuses what the app offers. The RSVP toast says *This
  event has ended.* Cancelling an RSVP stays allowed. Probe: `scripts/oneoff/probe-group-custom-0506.mjs`.
  **So a new event starts today or later** (`GroupEventForm`, review 2026-11-23): `createGroupEvents` writes the host's
  RSVP with the event, and the database would refuse it for a past date, leaving an event its host is not on. The date
  picker's minimum is today and a past date disables *Create event* with *Pick today or a later date.* An edit may still
  move an event's date.
- **Join / Leave and + Invite** in a group's header are compact pills; the joined state reads *✓ Joined* (its name
  for a screen reader still says tap to leave, and leaving asks first).
- **Removing a member** (the ✕ on Members) is for the owner and moderators only, never on yourself or the owner, and
  a moderator cannot remove another moderator.
- **Repeating events** (`seriesDates` in `lib/eventSeries.js`): Weekly, Every 2 weeks and Monthly write 10, 8 and 6 separate
  `group_events` rows sharing a `series_id`, in one insert; the form says how many and that the series then ends. Monthly keeps
  the day of the month, clamped to a short month's last day (Jan 31, Feb 28, Mar 31).
- **The host's event tools** (owner 2026-11-19; `src/components/GroupEventPage.tsx`, host only). **Edit** reopens
  `GroupEventForm` on that event (`editId` in its draft: no group or repeat choice) and saves through `updateGroupEvents`;
  on a series, a checkbox applies the title, time, meeting spot, details and cap to the later events too, whose dates
  never move. A series event also shows a *This series* card: how many are left and the last date, **Add N more**
  (`seriesExtension` continues the cadence after the last date, from today on for a series that already ran out, and `createGroupEvents` writes the round under the same `series_id`),
  and **Cancel this and the N after it** (`seriesLater`, `deleteGroupEvents`, one confirm). The host's 10-day reminder
  for the last event of a series says it is the last. Only the host may edit (the `group events edited by the host`
  policy); on another host's event an organizer gets only the two cancel buttons (2026-12-24).
- **Share an event** (owner 2026-11-13). A public group's event sheet offers *Share this event*: Text, Email,
  Facebook, Copy link and More… (`ShareVia` with `facebook`). Facebook's dialog takes only the link, so the message is
  copied first, to paste into a post or a Facebook group. The message carries the title, date, time, place and group,
  because events are members-only (RLS): `?group=<id>&event=<id>` opens the event sheet for a member, and the group's
  About with *Join … to see this event and RSVP* for anyone else. A private group's events offer + Invite only.
- **Discover — near a place** (0396). *Near a place* searches every crag, peak and area in the catalog (`GroupPlaceSearch`),
  then lists the groups whose home area lies within 25, 50, 100 or 250 mi of it (shown in the climber's units), nearest
  first; each card says how far it is. It combines with the search box and the state dropdown. A crag or region page's
  partners card links to *Climbing groups near <area>*, which opens Discover already set to that area. This is
  Meetup's model (search any location, then a distance around it), on the places the app already knows, for the
  climber planning a trip somewhere they do not live.
- **Where it climbs** (required since 0516, asked right after the name; `GroupPlaceFields`). A catalog area, or, behind
  *Not in the catalog? Enter a place yourself*, a place name and a **state or province picked from a list**, stored in
  `location` as "Squamish, BC". The group is filed under its area's state first (`groups.region` = `area_region`, else
  what `location` names), so a group placed at Squamish is under British Columbia whatever its text says, and the
  area's name is in its search text. *Based in* (optional, the town it meets from) is `location` when an area is
  picked. A group saved before 0516 with no area reopens its settings on the place it typed, and saving asks for the
  state. The area's state is its level-2 ancestor (`area_state()`); it and the area's name (`area_region`, `area_place`)
  are written only by the trigger below.
- **The area** is one catalog row (`groups.area_id`).
  Its point (`lat`, `lng`) is written only by the `groups_place_from_area` trigger from `area_point()` (the area's
  own coordinate, else its descendants' average, else its nearest ancestor's), so a client cannot place a group
  somewhere its area is not. The About tab reads *Climbs around <area>*. A group without one is never claimed to be
  near anywhere; it is still found by state and by search.
- **Recommended** order on Discover and Your groups: groups sharing a discipline with you first, then home state, then
  where you climb.
- Private groups are listed only to their members; an invitee finds one under Requests.
- **Form a crew from a group** (owner 2026-11-14): any active member sees *Form a crew from this group* at the top of the
  *Members* tab once someone else is in it. `GroupCrewPicker` lists the roster (you and blocked climbers left out), up to
  11 picks (a crew holds 12), then *where*: one of your saved climbs (`crewPickGroups`, as *Climb again with a past crew*)
  goes straight to `formCrew`; *At an area…* hands the picks to `StartCrewSheet`. Picks get ordinary crew invites they
  accept or decline. The group is only where the names came from: the crew has no `group_id` and does not name it. The
  crew starts **private** (0426) when the group is private, so its roster stays as closed as the group's; the climber can
  switch it to *Listed* before starting.
- **Recent posts from your groups shows three** (owner 2026-11-18): *Your groups* lists the first three of its (up to 15) posts, and a full-width *Show N more posts* dropdown (`recentOpen`, `aria-expanded`, a `Chevron`) opens the rest in place; *Show fewer posts* folds them back. Three or fewer posts draw no button.
- **Long text opens in place** (2026-10-28): a post in *Your groups* (`groupPostPreview`) stops at five lines with *See more*, and a Discover card's blurb (`groupDiscoverCard`) at three. Both use the `groupPostMore` key the group's own post view uses, so a post opened in the feed is open in the group too.

## 2. How it works
**Two reads, since 0487.** `useMyGroups` reads the groups you have a row in (member, asked to join, or invited),
with their rosters, and copies them into `createdGroups`: Your groups, Events and Requests are built from
that. The groups you are NOT in are never read whole. `useDiscoverGroups` asks `discover_groups()` for one page of
20 (the text query, the state held in `groupPlace` as `"st:<region>"`, the point and radius from `groupNearEff` (a picked place's, else your zip's under Near you), the
sort, and what *Recommended* ranks by: your disciplines, home region and climbing regions) and returns the loaded
pages with the total; `useDiscoverGroupFacets` reads the chip counts; Your groups' *Recommended for you* is the same
function with a limit of 3. App hands the tab one object, `groupDiscover`, and a failed read is
`groupDiscoverUnavailable`, which the list says in place of its empty state. A group you are not in that is open on
its own page or in the join sheet is read by id (`useGroupById`), so a filter change or your own join cannot pull it
out from under the page; `groupsKnown` is the merged list those sheets look a group up in. Whenever your own groups
are re-read (after every join, leave, request and edit) `refreshGroupDiscovery` marks the Discover reads stale.

The database lists public groups that Safety has not taken down and that you are not an active member of. Both
functions are `security definer` because *Most members* and *Most active* need numbers a non-member cannot read row
by row (0318); they return a member count and an order, never a roster row or a post. `groups.region` and
`groups.search_text` are generated columns, so no client can write them.

A guest (and a build with no database) keeps `discoverGroupList(q, sort, where, near)`, which filters the
groups made on this device in the browser, and the tab pages that list itself (`DISC_PAGE`). With a
place picked, *Recommended* becomes *Nearest* (`groupNearMi`). `openGroupsNear` is the area page's way in. Your home
region comes from `regionOfPlace(location)` (`lib/db.js`), which reads a trailing two-letter code first and then the
longest full state/province name; `region_of_place` is its SQL twin, and `check:search-norm` section 5 keeps the two
region tables one. Your climbing regions are your `partner_areas` paths matched against `useStates()`.

A group's feed is live (0326): `useGroupFeed` is a `useLiveQuery` (`lib/live.js`) subscribed over Supabase Realtime to
`group_posts` and `group_post_reactions`, so a post, edit, pin, delete or reaction another member makes refetches the
feed within about a second. Realtime applies the same member-only RLS; a DELETE carries only the id, so it is matched
against the posts already held. A post ClimbMatch Safety takes down leaves every member's feed at once too (0380): RLS
stops that UPDATE reaching them, so a trigger broadcasts the bare id on the public `moderation` topic and `lib/live.js`
treats it as a DELETE. Probe: `scripts/oneoff/probe-live-takedown.mjs`.

- **Reactions are emoji, in Facebook's bar (2026-11-05).** On a post, Like gives the thumbs-up; resting the mouse on it, holding it, right-clicking it, or tapping the reaction count pops a floating pill of the 21 emoji over that button (`ReactionPicker`, emoji only, your pick on a blue disc), and the count line stacks the top three emoji on small discs (`reactionEmoji`). The same bar serves every comment thread (`Comments`), whose React button shows your pick as its emoji alone beside an add-reaction face (2026-11-18). Detail in `docs/guards/social-and-crews.md`.
- **Optimistic taps (2026-10-29).** On a real group, a post's reaction, pin and edit, an event RSVP and declining an event invite change the cached rows (`group-feed`, `group-events`, `my-event-invites`) through `patchQueries()` before the write, and the returned undo restores them if it fails. Accepting or declining a group invite takes the invite off the list on the tap (`acceptInvite`, `declineGroupInvite`, 2026-12-25), but *You’re in* still waits for the server. Joining a group and *Approve all* wait for the server altogether, because the server decides the outcome (approval needed, invite withdrawn, how many were approved).

## 3. Files
| File | Key symbols |
|---|---|
| `lib/useGroupMembership.js` | `useGroupMembership`, getting into a group and out of one: `groupJoinTap` (the one button), `groupJoinBtnLabel`, `sendGroupJoinRequest`, `withdrawGroupReq`, `joinGroupAgreeing`, `answerGroupInvite`, `declineGroupInvite` (they left `App` on 2026-12-26, unchanged) |
| `lib/useGroupDiscover.js` | `useGroupDiscover`, the hook `App` calls for finding a group to join: the filters `groupQuery`, `groupPlace`, `groupNear`, `groupSort`, Near you (`groupNearYou`), the list `groupDiscover`, its failure `groupDiscoverUnavailable`, `groupRecommended`, and `discoverGroupList` for a guest (it left `App` on 2026-12-26, unchanged) |
| `lib/useGroupFeeds.js` | `useGroupFeeds`, the hook `App` calls for the READ half of groups: `groupPostsAll` and `eventsAll` (every group's posts and events as the screens read them, a real group's rows laid over the local ones, your own id as 0), and the reads behind them `groupFeedQ`, `openGroupFeedQ`, `groupEventsQ` (it left `App` on 2026-12-26, unchanged). Posting, joining and RSVPs are still handlers in `App` |
| `ClimbMatch.jsx` | `groupsKnown`, `groupDiscoverCard`, `openGroupsNear`, `groupsTab`, `openGroupId` |
| `src/components/GroupPlaceFields.tsx` | `GroupPlaceFields`, the form's *Where it climbs* (a catalog area, or a typed place and its state) and *Based in* (0516) |
| `src/components/GroupPlaceSearch.tsx` | `GroupPlaceSearch`, the catalog search behind *Near a place* and the form's *Where it climbs* |
| `src/components/PartnersHereCard.tsx` | `onGroupsHere`, the area page's *Climbing groups near* link |
| `src/components/GroupPage.tsx` | `GroupPage`, an open group (out of `App`, 2026-12-26): the header, the four tabs, the welcome note, who you are in it. Everything it needs from `App` is a named prop |
| `src/components/GroupPostCard.tsx` | `GroupPostCard`, one post in the Discussion: words, photo grid, counts, Like · Comment · Share, its comments |
| `src/components/GroupPostMenu.tsx`, `src/components/GroupPostShareSheet.tsx` | a post's ⋯ menu; sending a post's link to a friend or a crew |
| `src/components/GroupComments.tsx` | `GroupComments`, the comments under a post or an event: one wiring of the app's comment handlers for both |
| `src/components/GroupEventPage.tsx` | `GroupEventPage`, one event (`openEvent`), with the host's series tools |
| `src/components/GroupInviteSheet.tsx`, `src/components/GroupEventInvite.tsx` | inviting friends to a group and to an event; both draw `src/components/GroupFriendPicker.tsx` |
| `src/components/GroupJoinAskSheet.tsx`, `src/components/GroupReportSheet.tsx`, `src/components/GroupMemberActionSheet.tsx` | the rules-and-questions sheet; reporting a group, post or comment; removing, banning or declining someone. What is typed in each lives in the sheet, not in `App` |
| `src/components/GroupFormSheet.tsx`, `lib/useGroupFormActions.js`, `lib/groupDraft.js` | the *Create a group* / *Group settings* form; saving it, deleting the group and handing it over; what the typed form becomes on the group, or why it cannot be saved yet |
| `lib/useGroupPageState.js` | `useGroupPageState`, what an open group remembers while another screen covers it: the draft per group, the post being edited, the sort. The drafts go when the account changes |
| `lib/useGroupPostActions.js` | `useGroupPostActions`: edit, pin, react to, save and delete a post |
| `lib/useGroupEventActions.js` | `useGroupEventActions`: RSVP, invite, cancel, extend or end a series |
| `lib/groupRoster.js`, `lib/groupFeedOrder.js` | pure: who is in the group (the count and the rows read one list); which posts show and in what order |
| `src/components/GroupDiscussionTab.tsx` | `GroupDiscussionTab`, an open group's Discussion tab (lifted from App, PR62) |
| `src/components/GroupAboutTab.tsx` | `GroupAboutTab`, an open group's About tab |
| `src/components/GroupMembersTab.tsx` | `GroupMembersTab`, an open group's Members tab (roster and member requests); the first `MEMBERS_FIT` (7, the rows that fill a 390x844 phone, measured 2026-11-23), then *Show N more members* unfolds the rest in place; *Search members* by the heading opens a `ListPage` with a name search and a sort (group order, name, moderators first) |
| `src/components/GroupEventsTab.tsx` | `GroupEventsTab`, an open group's Events tab; past three past events, *All N past events →* opens a `ListPage` with a search by name or place and newest/oldest. Both group pages stack at 792, over the group view and under the event (795) or the Remove sheet (860) a row opens |
| `src/components/GroupJoinQuestionsEditor.tsx` | `GroupJoinQuestionsEditor`, the membership-questions editor in the create-group form (PR63) |
| `src/components/GroupCustomizeFields.tsx` | `GroupCustomizeFields`, the form's *Make it yours* section: colour, announcement, welcome message, links, moderator title (0506) |
| `src/components/GroupEventForm.tsx` | `GroupEventForm`, the create-an-event sheet, and the editor for one |
| `lib/eventSeries.js` | `SERIES_COUNTS`, `seriesDates`, `seriesExtension`, `seriesLater`: the dates of a repeating series |
| `lib/groupRules.js` | `groupVisOf`, `groupCanHostEvent`, `groupJoinPath`, `groupJoinLabel`, `GROUP_TOPICS`, `groupWhere` (moved out of `ClimbMatch.jsx`, PR62) |
| `src/components/GroupsTab.tsx` | `GroupsTab`, the Groups screen body (Your groups, with Your posts / Saved posts; Events; Discover), lifted from App in PR61; App passes it the helpers above |
| `lib/db.js` | `useMyGroups`, `useDiscoverGroups`, `useDiscoverGroupFacets`, `useGroupById`, `refreshGroupDiscovery`, `createGroupRow`, `updateGroupSettings`, `uploadGroupPhoto`, `setGroupVisibility`, `createGroupEvents`, `updateGroupEvents`, `deleteGroupEvents`, `regionOfPlace`, `regionAbbr`, `groupRegionOf`, `splitTypedPlace`, `PLACE_REGION_LIST`, `knownRegion`, `useMyPartnerAreas`, `useStates`, `useGroupFeed`, `useAreaPoint` |
| `lib/search.js` | `searchMatches` |
| `lib/live.js` | `useLiveQuery` — the Realtime subscription behind the live feed |
| `src/components/GroupCrewPicker.tsx` | Form a crew from this group: pick members, then a saved climb or an area |
| `src/components/GroupPhotoFields.tsx` | `GroupPhotoFields`, the form's avatar and cover photo pickers (0454) |
| `supabase/migrations` | 0090, 0178, 0230, 0258, 0260, 0318, 0326, 0396, 0454 (avatar and cover); 0426 (private crews, used by Form a crew); 0487 (`discover_groups`, `discover_group_facets`, `region_of_place`, `groups.region`, `groups.search_text`); 0516 (`area_state`, `groups.area_region`, `groups.area_place`: the region from the area first) |
| `scripts/oneoff/probe-group-region-from-area-0516.mjs` | Replays the migrations into PGlite: a group placed at Squamish is under British Columbia, a typed "Squamish, BC" too, a forged area state is overwritten |
| `scripts/oneoff/verify-0487-discover-groups-pglite.mjs` | Replays the migrations into PGlite and asks Discover's questions as real callers: who is listed, search, state, distance, each sort, paging, grants |

## 4. Data
`groups` (`visibility`, `event_policy`, `policy`, `location`, `blurb`, `area_id`, `lat`, `lng`, `area_region`, `area_place` (trigger-written), `avatar_url`, `cover_url`; generated: `region`, `search_text`), `group_members` (`role`, `status`),
`group_posts`, `group_post_reactions` (both in the `supabase_realtime` publication since 0326), `group_events`, `group_event_rsvps`, `partner_areas`, `areas` (state rows and `path`).

## 5. Known gaps
- A group saved before 0516 with no area and a place naming no state stays under *Other* until its organizer saves
  its settings (the form then asks for the state).
- A place typed instead of picked has a state but no point, so it is found by state and search, never by distance.
- Discover's pages are cut by offset, so a group created between two reads can shift a row onto the next page (the
  list drops the repeat). *Most members* and *Most active* count members or find the last post for every group the
  filters match before cutting the page; past tens of thousands of groups those two sorts want a stored count and
  last-post time on `groups`.
- A climber in a very large number of groups still reads all of their own groups and rosters at once (`useMyGroups`).
- *Near a place* measures from a catalog area, not from a town or zip; a town-based group picks the crag or region it
  climbs at.

## Creating a group (audit 2026-12-17)

The Create sheet (`GroupFormSheet`, opened by `groupForm` in `ClimbMatch.jsx`; `submit` is in `lib/useGroupFormActions.js`) is one form with Group settings. Signed in, it stays open with `busy` set and a "Creating…" button until `createGroupRow` resolves; only then is the group listed (no toast since 2026-12-26: the new group is on screen). A refused insert leaves the draft in place with the error in the form. Signed out, the group lives on this device and says so. `createGroupRow` writes every column the form collects, including `rules`, `invite_policy` and `area_region`.
