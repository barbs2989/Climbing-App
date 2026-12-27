# Live channels

A live channel is an open connection from the app to the server, so that something new appears on screen without a reload. This part is how messages, typing, comments, group posts, crew changes and "who is viewing" arrive.

## What it does

There are three kinds. A **table change** channel hears that a database row was added, changed or deleted. A **broadcast** channel passes a short message between open apps and stores nothing. A **presence** channel shows who is currently connected.

| Channel | Kind | Listens to | What updates |
|---|---|---|---|
| `inbox:` + your id | table change | new `messages` to you; new `crews_messages` | the unread badges and the message lists |
| `messages:` + your id + theirs | table change | new `messages` between the two | the open direct chat |
| `crews-messages:` + crew id | table change | new `crews_messages` for that crew | the open crew chat |
| `dm-typing:` + both ids | broadcast `typing` | the other person typing | the typing line in a direct chat |
| `crew-typing:` + crew id | broadcast `typing` | a crew member typing, with a first name | the typing line in a crew chat |
| `crew-gear:` + crew id | broadcast `changed` | a gear or ride change | the crew card's gear and rides |
| `route-presence:` + climb id | presence | people on that climb | "viewing now" on the climb |
| `live:` + query name | table change | the tables a list reads | comments, group feed, your crews, your crew invites |
| `moderation` | broadcast `taken_down` | content that was hidden or removed | every live list holding it |

The `live:` channels watch:
- comments: `comments`, `comment_reactions`
- the group feed: `group_posts`, `group_post_reactions`
- your crews: `crews`, `crew_members`, `crew_day_acks`, `crew_removal_votes`
- your crew invites: `crew_members`

## Step by step

**A live list**
1. The screen reads its list and opens a channel.
2. A change arrives. The app checks whether it touches what the list holds.
3. If so, it waits 0.3 seconds to gather related changes, then reads the list again. It does not use the row sent over the channel.
4. After a dropped connection comes back, it reads once more.

**A new message**
1. The row is added by the sender.
2. The server sends it to open apps allowed to read it.
3. The app looks up the sender's name and adds it to the chat.
4. If that chat is open it is marked read; if not, the badge goes up.

**Typing**
1. Each keystroke may send a ping, at most one every 2 seconds.
2. The other side shows "typing" for 4 seconds after the last ping.

**Viewing now**
1. Opening a climb joins its channel.
2. With "visible while browsing" on, your name and photo are shared. Off (the start setting), you join under a random id and are only counted.
3. You are not counted in your own number.

**Gear.** After saving, your app pings the crew channel; others read their crews again.

## States and edge cases

- With no database connection, nothing is opened.
- Guests can hear public lists and count on climbs; message channels need sign-in.
- A message you already have is not added twice. Your own typing and messages are ignored.
- The server cannot filter deletions, so the app checks each one against what it holds.
- A filter is used only for up to 100 plain ids; otherwise the app checks every change itself.
- If a channel hears nothing, lists still refresh in the usual ways (your crews also refresh when you return to the window).
- Message edits, deletions and read marks are not sent live by the message channels.

## Rules

- Table change channels send a reader only rows that the database rules let them read.
- When a row is hidden from you, the server does not send that change. For that, the database broadcasts the table and id on `moderation`, and the app treats it as a deletion.
- The broadcast and presence channels have no database rules: the app does not mark them private.
- These tables are published for live changes: `messages`, `crews_messages`, `comments`, `comment_reactions`, `group_posts`, `group_post_reactions`, `crews`, `crew_members`, `crew_day_acks`, `crew_removal_votes`.

## Reads and writes

- Reads the tables above through the live connection, and `profiles` to name a message sender.
- Writes nothing to the database. Arrival in the open chat marks it read through the messaging functions.

## What else changes

- Badges, typing lines, counts and lists update while the app is open.
- With the app closed, nothing here arrives; phone notifications are a separate part.
- A hidden or removed item disappears from open lists.

## Limits and known gaps

- Not every list is live; others update on their own timers or when read again.
- Not confirmed: the live project's publication and channel settings; the table list comes from the migrations.

## Where the code is

- `lib/live.js`: `useLiveQuery()`; `lib/liveMatch.js`: `liveChangeTouches()`, `inFilter()`
- `lib/presence.js`: `useRoutePresence()`, `presenceSplit()`; `lib/browse-visibility-pref.js`
- `ClimbMatch.jsx`: the message and typing channels
- `lib/db-crews.js`: `useMyCrews()`, `useMyCrewInvites()`, `useCrewGearSync()`, `pingCrewGear()`
- `lib/db-comments.js`: `useComments()`; `lib/db-groups.js`: `useGroupFeed()`
- `lib/CrewGearList.jsx`
- `SUPABASE_FUNCTIONS.sql`: `broadcast_moderation_takedown()`
- `supabase/migrations/0071_realtime_messages_publication.sql`, `supabase/migrations/0326_realtime_comments_and_group_posts.sql`, `supabase/migrations/0448_crew_member_propose_days.sql`, `supabase/migrations/0590_crew_removal_votes.sql`
