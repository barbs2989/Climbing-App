# Comments

These three database tables hold every comment thread in the app, the likes on comments, and the reactions to them.

## What it does

**`comments`: one row per comment or reply.**

| Column | Meaning |
|---|---|
| `id` | the comment's id |
| `target_id` | what it is about (see below) |
| `user_id` | the author |
| `parent_id` | the comment it replies to, if any |
| `text` | the words. No length limit in the table |
| `edited` | true once changed |
| `deleted` | true for a removed comment kept as a placeholder |
| `likes` | a count the database keeps itself |
| `created_at`, `updated_at` | when written and last changed |
| `moderation` | `visible` (start), `held` or `removed` |

`target_id` says where the thread is: a climb's or area's id; a climb id with `_pitch_` and a number for one pitch; a climb id with `__photo__` and an address for one photo; `gp_` plus a group post; `ge_` plus a group event; `tr_` plus a trip report. Older threads end in `__planner`, `__partners`, `__safety` or `__conditions`.

**`comment_likes`: one like per climber per comment.** `comment_id`, `user_id`, `created_at`.

**`comment_reactions`: one reaction per climber per comment.** `comment_id`, `user_id`, `reaction` (1 to 24 lower-case letters or digits), `created_at`. Picking another replaces it.

## Step by step

**Posting**
1. The climber writes and sends. The app adds a row.
2. The database screens the words; a match holds the comment.
3. It queues a phone alert for the person replied to, anyone named with `@username` (up to 10), and the owner of a trip report commented on.

**Editing.** The app saves the new words and sets `edited`.

**Deleting**
1. The app counts the replies.
2. With replies, the row stays with `deleted` set and the text emptied.
3. Without, the row is removed.

**Liking and reacting.** A like adds or removes a row; a trigger raises or lowers `likes`, never below zero. A reaction is saved over the old one, or removed.

**A group organizer removing a comment.** `remove_group_comment()` marks it deleted and empties it, in group posts and group events only: "Only the group's organizer or a moderator can remove this comment".

**Phone alerts.** Every minute the database job `push_comment_flush()` takes queued alerts at least 45 seconds old, up to 500. It skips deleted, hidden or unreadable comments. If the words changed it re-queues, at most 3 times. Queued alerts older than a day are dropped.

## States and edge cases

- A comment being sent shows "Sending…" until it is stored.
- Threads update live while open.
- Guests can read comments but not post, like or react. A guest reads a trip report's thread only when the report is public.
- When a report's setting changes, its thread follows at once: comments already written stay stored, and are read only by whoever can read the report now.
- A `held` or `removed` comment is seen only by its author and admins.
- A suspended or banned account cannot post, edit, like or react.
- The bell shows replies, mentions and new comments in your threads from the last 30 days, at most 30, re-checked every 5 minutes.
- A comment whose climb or area no longer exists is left out of alerts.

## Rules

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| `comments` | anyone, if the target is readable and the comment is not hidden | signed in, as yourself, where the target is readable | the author | the author |
| `comment_likes` | wherever the comment is readable | yourself; not on a comment by someone who blocked you | no policy | yourself |
| `comment_reactions` | wherever the comment is readable | yourself | yourself | yourself |

"Readable target": a group post thread needs group membership; a group event thread needs access to the event; a trip report thread needs the report to be readable by you (0698). That is the report's own rule: its reporter always; anyone else only while the report is not held or removed (an admin still reads a held one that its setting already lets them read), and then by its setting: public, the confirmed members of its crew, or the reporter's friends. A report set to private has a thread only its reporter reads. A group post, group event or trip report thread whose post, event or report no longer exists is readable by nobody. **Every other target is readable by everyone.**

The `likes` number cannot be set by a client. `moderation` changes only through ClimbMatch Safety.

## Reads and writes

- `comments`: read by every thread and by comment alerts; written by post, edit, delete and group removal.
- `comment_likes`, `comment_reactions`: written by the like and reaction controls, read with the comments.
- The phone alert queue `push_comment_pending` is filled from new comments.

## What else changes

- A new comment can raise a phone alert and a bell alert.
- Hiding or removing a comment sends a live message on the `moderation` channel so open screens drop it.
- Three reports hide a comment automatically.
- Deleting a comment's row deletes its replies, likes, reactions and queued alerts.
- Deleting an account deletes its comments (and with them the replies under them), likes and reactions.

## Limits and known gaps

- A block does not hide comments from either side; it only stops likes on a comment by someone who blocked you.
- The reaction rule accepts any short key, not only the ones the app draws.

## Where the code is

- `lib/db-comments.js`: `fetchComments()`, `useComments()`, `addComment()`, `editComment()`, `deleteComment()`, `setCommentLike()`, `setCommentReaction()`, `useCommentAlerts()`, `fetchCommentPlace()`, `commentThreadOf()`
- `src/components/Comments.tsx`
- `SUPABASE_FUNCTIONS.sql`: `comment_target_readable()`, `comment_likes_count()`, `comments_guard_likes()`, `push_on_comment()`, `push_comment_flush()`, `remove_group_comment()`
- `SUPABASE_SCHEMA.sql`
