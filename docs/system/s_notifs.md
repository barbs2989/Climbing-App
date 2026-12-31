# Notifications

The bell's list: everything that waits on your answer or that happened around your climbs, crews and friends. This part also holds the small card that asks to send notifications to your phone.

## What it does

**The bell** is at the top of the screen with a count. A tap opens the list: a sheet on the phone, a page in the centre column on the website. The Menu's *Notifications* row opens it too, and Home folds the same rows open in place.

**The list**
- *Back* (←) at the top left closes it. *Archive all* at the top right shows when there is at least one notification.
- A hint: "Tap a notification to read it in full · swipe right to archive, left to clear". On the website it says to click instead.
- **Requests** comes first: friend requests, then everything else you can answer or that is filed as a request. *See all requests ›* opens Requests on the Crews tab.
- **Activity** is the rest.
- New rows sit on a blue background with the word NEW, and come before older ones. Otherwise newest first.
- At the right of a row is how long ago it happened. A reminder has no time.

**One row.** A picture or icon and the first clause, cut at two lines. A tap unfolds it: what it is ("Reply", "Crew invite", "Kudos"), the rest of the text, a button that goes there (for example *Open the crew*, *View profile*, *Mark your crew*), *Archive* and *Clear*.

**A friend request.** Its row has *✓ Accept*. The ⋯ button holds *Decline* and *Archive*. Swiping left declines, swiping right archives. Tapping the name opens the profile.

**A climb tag.** "Were you there?" with *I was there* and *Wasn't me*.

**Archived (N) →** opens a page of archived rows with a search box, and *Restore* and *Clear* on each.

**The phone notification card.** "Get a buzz when someone replies?" with *Turn on* and *Not now*. On an iPhone in Safari it explains adding ClimbMatch to the Home Screen instead, and has only *Not now*.

**What makes a notification**

| Kind | When | How long |
|---|---|---|
| Friend request | someone asked | until answered |
| Friend request accepted | someone said yes to you | 14 days |
| Kudos | on a climb you logged | your 30 newest |
| Vouch | someone vouched for you | 60 days |
| Vouch to finish | the climb your vouch rested on no longer counts | until fixed |
| Replies, mentions, comments | on your comments, posts, trip reports and threads you joined | 30 days, 30 newest |
| Crew invite, someone asking to join | a crew | until answered |
| Someone joined a crew you are on | they joined after you | 30 days |
| Upcoming climb | the day everyone confirmed, or the day the organizer locked in a crew you are in, is 3 days away or less | until the day |
| How did it go | after a crew trip, until you write it up | 45 days |
| Who showed up | the database says a trip is open to report | while open |
| A crewmate's report about you | you were not marked on time | 37 days |
| Another climber logged your objective | another climber's report, or a private one with no name. It says "climbed" only for a finished climb; otherwise "tried", "turned around on", "worked on", "reported conditions on", or "logged" for a fall, a hang or a private log with no style | 30 days |
| Did you climb it? | a target day passed | 30 days |
| Conditions on a climb you logged | a conditions-only report | 30 days |
| Fire near an objective, or red flag weather over it | from the fire map's data | while active |
| Back in season | an unfinished climb is in its best months | that season |
| Anniversary | within 2 days of the date you finished a climb in an earlier year. It says "today" only on the day itself; on the others it gives the date | those days |
| Groups | requests, invites, declines, reports to an admin, new events (14 days), your event today or tomorrow, an opened spot (14 days), messages in an event from the day before | as stated |
| Notices | from the review team or the database: an edit approved or not, a crew answer, a group approval | your 50 newest |

## Step by step

**Opening the list.**
1. A tap on the bell opens it. Rows are already loaded.
2. Each row drawn is saved as seen, so the count drops at once.
3. The highlight stays while you look, and goes when a list is opened again more than 2 minutes later.
4. After 0.8 seconds without another change, the lists of seen, archived and cleared ids are saved to `notification_state`. The account's copy is read first and merged, so two devices do not undo each other.

**Staying up to date.** While the app is in front, what other climbers do to you is asked again every 2 minutes, and news every 10, fires and red flag warnings at your objectives included. Opening a list asks for whatever is over a minute old (fires and warnings: over 5). Coming back to the app does the same for most rows; there, fires wait until they are 10 minutes old. Crews are also live.

**Archiving, clearing and restoring.**
1. *Archive* hides the row and puts it under Archived. A notice is also marked read in `user_notices`.
2. *Clear* hides it for good. A notice is deleted from `user_notices`; if that fails, the row comes back.
3. *Restore* brings an archived row back, and marks a notice unread again.
4. *Archive all* archives every row and every friend request. Nothing is deleted.
5. Clearing an archived friend request declines it.
6. Putting away an *Upcoming climb* reminder is for that crew and that day: if the crew moves to another day, the reminder comes again. Putting away "You logged … but haven’t written it up" is for that one logged climb. Putting away an anniversary is for that year: it comes again the next.

**Accepting a friend request.**
1. The climber moves to your friends at once and the row leaves.
2. The answer is written to `connections`. If it fails, both changes are undone.
3. If the request was withdrawn meanwhile: "That request is no longer open — <name> may have withdrawn it."

**Turning on phone notifications.**
1. You send a friend request, start or ask to join a crew, send a message, or propose a day. If this device can take notifications and they are off, the card appears.
2. *Turn on* makes the browser ask. The app never calls the browser's question before that.
3. On yes, the device's address is saved through `push_subscribe`, and you see "Phone notifications are on for this device".
4. If the browser refuses: "Notifications are blocked for ClimbMatch in this browser's settings". Any other failure points you to Settings › Notifications.
5. *Not now* hides the card for 30 days on this device.

## States and edge cases

- **Loading:** "Loading your notifications…". The list is also held back until your saved read marks answer, so old rows do not flash up as new.
- **Could not load, nothing to show:** "Couldn't load your notifications — this is not an empty list. Check your connection and try again." Friend requests and replies have their own versions of that line.
- **Could not load some:** the rows that did load, under "Some notifications couldn't load. They'll show when the connection is back."
- **Empty:** a green tick and "You're all caught up."
- **Archived search with no match:** "No archived notifications match “…”."
- **Guest:** nothing is read, so there are no rows. In place of the green tick the list says "Sign in to get notifications — friend requests, crew invites, messages and news on your climbs land here." with a *Sign in* button, which closes the list and opens the sign-in window. Home says the same.
- **The save fails:** once, "Couldn't save which notifications you've read — they may show as new next time."
- **A place that is gone:** "That isn't available any more."
- **Limits.** The account keeps 300 ids in each of the three lists; ids still on screen are kept before old ones. A swipe acts after 170 pixels. Comment alerts look at your last 300 comments, 100 group posts and 200 logs.
- **Swiping** is for touch. On the website Home's rows show *Archive* and *Clear* when you point at them; in the bell's own list you unfold the row.

## Rules

- You can read only your own notices, read marks and saved devices. The database checks this on every read.
- Switches in Settings › Notifications turn off five kinds: crew, conditions, objectives, requests, discussion. A row with no kind (an anniversary, an event reminder) and rows about your own edits are not covered by those five.
- Blocked climbers' replies, event messages and invites are left out. Friend requests from someone you restricted are not shown.
- A private report on your objective says "Someone" and never who.
- Unread chats are not counted on the bell. They have their own count on Messages, though Home lists them among what waits on you.
- Phone notifications belong to one account per browser. If another account signs in, the device is unhooked.

## Reads and writes

- `user_notices`: read (50 newest, again every 2 minutes), marked read or unread, deleted.
- `notification_state`: read marks, archived, cleared and the switches; read and written.
- `connections` (requests and answers), `blocked_users`, `restricted_users`, `kudos`, `profiles` (names and pictures).
- `crews`, `crew_members`; database functions `my_trip_recaps` and `my_trip_reports_about_me`.
- `comments`, `group_posts`, `climb_logs`, `routes`, `areas` (to find replies and name their place).
- `group_members`, `groups`, `group_join_answers`, `group_join_declines`, `group_reports`, `group_events`, `group_event_invites`.
- Database functions `vouches_about`, `objective_private_logs`, `log_tags_for_me`, `respond_to_log_tag`.
- `push_subscriptions` with `push_config`, `push_subscribe` and `push_unsubscribe`.
- On the device: `cm_push_ask_until`, `cm-push-owner`, `climbmatch-notif-prefs`.
- Outside: the browser maker's push service, which gives the device its address. The sending is done by the background function `send-push`, which this screen does not call.

## What else changes

- The bell, Home, the website's panel and Requests share one set of read marks, so seeing a row in one clears it in all.
- *I was there* on a climb tag makes the other climber's climb count; *Wasn't me* means it "no longer counts on Ranks", and Ranks is read again.
- A notice that a crew or group accepted you also makes the app read your crews or groups again.
- Accepting a friend adds them to Friends, Home's feed and the people you can message.

## Limits and known gaps

- Most rows are worked out on the device each time from the records behind them; only notices are stored as rows of their own. Undoing the thing (a withdrawn request) makes the row disappear.
- *Archive all* does not ask first. Everything can be restored.
- Past 300 cleared rows, the oldest ids are dropped.
- Phone notifications do not work in a native app wrapper: `pushSupport()` answers "unsupported" there.

## Where the code is

- `lib/NotifPanel.jsx`: the list, `NotifPanel()`.
- `lib/alertState.js`: merging read marks, order and the 300 limit. `lib/newAlerts.js`: what is new. `lib/notifParts.js`: the kind, the first clause and the button's words.
- `src/components/NotifMore.tsx`: an unfolded row. `src/components/NotifWhen.tsx`: "3h". `src/components/PushAskCard.tsx`: the phone card.
- `lib/LogTagConfirmations.jsx`: climb tags. `src/components/ListPage.tsx`: the Archived page.
- `lib/push.js`: `usePush()`, `enablePush()`, `disablePush()`, `snoozeAsk()`.
- `lib/alertRefresh.js`: asking the list's reads again.
- `lib/alertsList.js`: what waits on you and the rest, for Home and the website's side panel, and the count.
- `ClimbMatch.jsx`: `mergedNotifs`, `openNotif()`, `archiveNotif()`, `deleteNotif()`, `maybeAskPush()`.
- `lib/db-moderation.js`, `lib/db-profile.js`, `lib/db-comments.js`, `lib/db-groups.js`, `lib/db-crews.js`, `lib/db-social.js`, `lib/db-logs.js`, `lib/db-contributions.js`: the reads and writes.
