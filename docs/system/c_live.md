# Live updates

This is the code that makes a screen change while you look at it: a new comment appears, a group post arrives, a taken-down post goes away, and a climb's page says who else is there. It uses "channels": open lines to the database service that carry news as it happens. There are three files: `lib/live.js` for lists, `lib/presence.js` for who is on a climb's page, and `lib/useChatLoading.js` for new chat messages. The chats open their own channels inside `ClimbMatch.jsx`.

## What it does

**`lib/live.js`**

- `useLiveQuery(options, rules)`: reads something as usual, and also listens to the tables it came from. When a change touches the rows it holds, it reads again. Each rule names a table, may name a filter for the server, and says how to tell if a changed row matters.
- `onTakedown(fn)` (internal): one shared channel, `moderation`, that carries the id of anything the team takes down.
- It also passes on `liveChangeTouches()` and `inFilter()` from `lib/liveMatch.js`.

It never edits the list from the message itself. A live message carries one bare row, without the writer's name or reactions, so the app asks for the list again under the normal reading rules.

Used by: comments (`lib/db-comments.js`), your crews (`lib/db-crews.js`), group posts (`lib/db-groups.js`) and crew invitations (`lib/db-partners.js`).

**`lib/presence.js`**

- `useRoutePresence(routeId, me)`: tells others you are on this climb's page, and returns who else is.
- `presenceSplit(entries, myId)`: turns the raw list into two things: `others`, how many other people are there, and `viewers`, those who chose to show a name and picture. You are left out of both.

**`lib/useChatLoading.js`** opens the first three of these; `ClimbMatch.jsx` opens the typing ones.

| Channel | Carries |
|---|---|
| `crews-messages:` + crew | New messages in the open crew chat |
| `messages:` + you and them | New messages in the open direct chat |
| `inbox:` + you | New messages in every chat that is not open, for the badge |
| `dm-typing:` + the pair | Typing in a direct chat |
| `crew-typing:` + crew | Typing in a crew chat, with a name |

`lib/db-crews.js` also opens `crew-gear:` + crew, which tells open crew cards to read gear and rides again.

## Step by step

**A new comment appears.**

1. A page reads its comments with `useLiveQuery`, which opens a channel of its own.
2. Another climber posts. The database sends the new row.
3. The rule checks that the row belongs to a thread this page shows.
4. The code waits 0.3 seconds, so several changes that come together cause one read.
5. The list is read again and redrawn.

**A post is taken down.** The database does not send a reader a change that hides the row from them. So a trigger sends the table's name and the row's id on the `moderation` channel. Each live list checks if it holds that id, and reads again if so.

**A deletion.** A deletion message holds only the row's id, and the server cannot filter it. The code listens to every deletion on that table and checks each against what is on screen.

**Opening a climb's page.**

1. `useRoutePresence` joins `route-presence:` + the climb's id.
2. If "visible while browsing" is on, it sends your id, public name and picture.
3. If it is off, it sends a random id made for this tab, and nothing about you.
4. When anyone comes or goes, the count and pictures are worked out again.
5. Leaving the page, or changing the setting, closes the channel.

**Typing.** Each side sends a small "typing" message. In a direct chat one is sent every 2 seconds at most. Your own is not sent back to you.

## States and edge cases

- **Failed or empty.** `useLiveQuery` returns the same states as any other read: loading, failed, or an answer. The live line cannot turn a failure into an empty list. If the live line itself fails, the list still works but does not change until its next normal read.
- **The line drops.** When it comes back, the list is read once more, because changes may have been missed.
- **The phone was asleep.** Chats do the same when you return to the app, and when the `inbox:` line comes back: the list of chats, the unread counts and the open chat are read again, and any other chat when it is opened. What was missed goes in at its own time. Only the first read of a sign-in takes a whole page: each later one asks only for rows newer than the newest a read has already brought back, because a row carries its photo inside it. A read still on its way is left to land, and then everything is read once more; one stuck for 30 seconds is waited for no longer.
- **More than a page was missed.** A later read that comes back full (50 for a chat, 100 for the list) may have left some out. The older messages leave the screen, and "Load earlier messages" brings them back in order, so no gap is hidden. One of yours that failed to send stays.
- **The first connection** does not cause an extra read.
- **Two screens with the same list** each get their own channel, so closing one does not cut the other.
- **Guest.** Public lists work live. On a climb's page a guest is counted, under an id made for the visit.
- **Alone on a page.** The count is 0, because you are not counted for yourself.
- **No climb open, or no database.** Presence answers nobody, and no channel opens. A list with no rules, or one switched off, opens no channel.
- **A long list of ids.** The server's filter takes 100 at most, and only plain letters, digits and `_ . : -`. Beyond that there is no filter, and the phone checks every row. That uses more data but gives the same result.

## Rules

- The list you see after a change follows the same reading rules as a reload.
- The database applies those rules to new and changed rows before sending them. It does not for deletions, which carry only an id.
- The `moderation` channel is public, and carries only a table's name and an id.
- "Visible while browsing" off still counts you in other people's number, with no name, picture or account id.

## Reads and writes

- Live service channels: `live:` (one per list), `moderation`, `route-presence:`, and the chat, inbox, typing and gear channels above.
- `lib/live.js` names no table itself. Its callers do; comments, for example, listen to `comments` and `comment_reactions`.
- The channels in `ClimbMatch.jsx` listen to `messages` and `crews_messages`, and read `profiles` for the sender's name.
- Presence is not stored in any table.
- Nothing here writes to the database. No file store, background function or outside service is used.

## What else changes

- A new direct message raises the unread badge if its chat is closed. If the chat is open, it is marked read.
- A change read by `useLiveQuery` refreshes only that one list, not every list of the same kind.
- When a phone notification arrives, `public/sw.js` separately tells an open app to refresh its notifications.

## Limits and known gaps

- A live list hears only about the tables in its rules. A climber who changes their name or picture does not cause a refresh. A comment's likes arrive because they change the comment's own row.
- The `moderation` channel stays open for the whole visit once opened.
- Not confirmed: which tables have live changes switched on. The code depends on it, but it is a database setting that the generated schema file does not show. A table that is off would connect and then stay silent.

## Where the code is

- `lib/live.js`: `useLiveQuery()`, `onTakedown()`.
- `lib/presence.js`: `useRoutePresence()`, `presenceSplit()`.
- `lib/liveMatch.js`: the 0.3 second wait, `liveChangeTouches()` and `inFilter()`.
- `ClimbMatch.jsx`: chat, inbox and typing channels. `lib/db-crews.js`: `useCrewGearSync()`.
- `SUPABASE_FUNCTIONS.sql`: `broadcast_moderation_takedown()`.
