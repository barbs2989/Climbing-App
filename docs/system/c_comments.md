# Comments

This is the code for the written conversations outside the chats: the Discussion on a climb or an area, a thread under one pitch or one photo, and replies to group posts, group events and trip reports. It also handles likes and reactions, and works out who should be told about a reply. It is one file, `lib/db-comments.js`.

## What it does

Every thread has an address, stored as `target_id`:

| Address | Thread |
|---|---|
| the climb's or area's id | its Discussion |
| id + `_pitch_` + number | one pitch |
| id + `__photo__` + picture address | one photo |
| `gp_` + id | a group post |
| `ge_` + id | a group event |
| `tr_` + id | a trip report |
| id + `__planner`, `__partners`, `__safety`, `__conditions` | older threads, now counted as the Discussion |

- `useComments(targetIds, prefixes)`: reads the threads a page needs, and refreshes by itself when somebody writes. A prefix asks for every thread that starts with it, which is how all photo threads of a climb are found.
- `fetchComments(targetIds, prefixes)`: the same read without the live part. Oldest first.
- `addComment(targetId, userId, text, parentId)`: writes a comment, or a reply when a parent is given.
- `editComment(id, text)`: changes the words and marks the comment as edited.
- `deleteComment(id)`: deletes it, or empties it if it has replies.
- `setCommentLike(commentId, userId, liked)`: likes or unlikes.
- `setCommentReaction(commentId, userId, reaction)`: one reaction per climber. A new one replaces the old, and no reaction clears it.
- `useCommentAlerts(uid, me)` and `fetchCommentAlerts(uid, me)`: the replies, mentions and new comments shown under the bell.
- `fetchCommentPlace(commentId)`: finds the page a comment is on, for a tapped phone notification.
- `commentThreadOf(targetId)`: turns an address into a page.
- `publicNameOf(profile, fallback)`: the name a climber chose to show. The real name if they allow it, else the @handle, else "Climber".
- `heldIds(data, id)`: says if a list already holds a comment.

## Step by step

**Posting a comment.**

1. The page adds a row to `comments`.
2. The database checks the writer, their account and that they can read that thread. The like count starts at zero whatever was sent.
3. The words are checked against a word list. A match sets the comment to "held" before anyone else sees it, and files an automatic report for the Safety team.
4. If it is not held, the database sends it to the content screening job. If that call fails, the comment still stands.
5. A reply, up to 10 @mentions, and a comment on a trip report are queued for phone notifications.
6. The thread and the bell are read again here. Other open screens hear of the new row and read again after 0.3 seconds.

**Deleting a comment.** The code counts the replies first. With none, the row is deleted. With replies, the words are emptied and the row is marked deleted, so other climbers' replies stay.

**Working out the bell.**

1. Read your last 300 comments, 100 group posts and 200 logged climbs.
2. Look for others' comments from the last 30 days: replies to yours, comments on your own posts and reports, and comments in threads you had already joined. Up to 300 threads are followed, your own first.
3. Look for your @handle. A first name counts only if you show your real name and the writer is your friend. Up to 100 comments are read for each name.
4. Each comment counts once: reply first, then mention, then thread.
5. Look up the place's name. A place that cannot be found is left out.
6. Return the newest 30, each with an 80-character piece of the text and a longer one of up to 600.

## States and edge cases

- **Failed or empty.** Every read throws when it fails. An empty list means no comments. If one of the reads behind the bell fails, the whole answer fails, so a failure is never handed on as "nothing new".
- **Guest.** Can read public threads. Cannot write; the box says "Sign in to add a comment."
- **Freshness.** Threads are fresh for 60 seconds, plus the live refresh. The bell is fresh for 60 seconds and read every 5 minutes while the app is in front.
- **Two quick likes** are harmless: the second is ignored.
- **A held or removed comment** still comes back to its writer, with its state.
- **No database.** Reads give an empty list and writes do nothing.

## Rules

- Anyone who can read the thread can read its comments. Group posts need group membership. An event thread needs the right to read that event. The other addresses are open at this level.
- Only the writer can edit or delete a comment. A suspended or banned account cannot post, edit, like or react.
- You cannot like a comment by someone who blocked you. This file does not remove comments of people you blocked; the calling screen does.
- Likes are stored one row per climber in `comment_likes`. The database keeps the total, so no phone can send its own number.
- A reaction is a short code of 1 to 24 small letters or digits.
- A climber cannot change the held or removed mark: "content is taken down or restored only through ClimbMatch Safety".

## Reads and writes

| Table | Use |
|---|---|
| `comments` | Reads, adds, edits and deletes |
| `comment_likes` | Adds and removes likes; read with each comment |
| `comment_reactions` | Adds, changes and clears; read with each comment |
| `profiles` | The writer's public name, handle and picture |
| `group_posts`, `groups` | Your posts, and the group's name for the bell |
| `climb_logs` | Your trip reports, for the bell |
| `routes`, `areas` | The name of the place a comment is on |

It listens to live changes on `comments` and `comment_reactions` through `lib/live.js`. No file store or outside service is called. The database, not this file, calls the `screen-content` background function.

## What else changes

- The database queues phone notifications in `push_comment_pending`. They wait 45 seconds by default, so a comment deleted or held in that time sends nothing.
- A push reads "… replied to you", "… mentioned you" or "… commented on your trip report".
- When the team takes a comment down, a live message makes open screens read the thread again without it.
- Deleting a comment also deletes its likes and reactions and takes it out of the bell.

## Limits and known gaps

- Looks wrong: `lib/db-comments.js:233`, `commentThreadOf()` has no case for a group event (`ge_`). It reads the address as a climb, finds none, and the alert is dropped at line 334. So a reply or mention in an event's thread is missing from this bell list, and `fetchCommentPlace()` finds no page for a tapped push about it, although the database does queue that push.
- Looks wrong: `lib/db-comments.js:144`, `deleteComment()` counts only the replies the writer can see. If the only replies are held or removed, the comment is deleted outright and the database deletes those replies with it.
- `setCommentReaction()` does not refresh the thread itself; the calling screen and the live refresh do.
- Neither this file nor the table sets a limit on a comment's length.
- Threads are read in one go, with no second page here.
- Not confirmed: whether live changes are switched on for these tables. That is a database setting the generated schema file does not show.

## Where the code is

- `lib/db-comments.js`: everything above. Screens import it through `lib/db.js`.
- `lib/live.js`: `useLiveQuery()`.
- `src/components/Comments.tsx`: draws a thread.
- `ClimbMatch.jsx`: collects the addresses and holds the like, reaction and delete actions.
