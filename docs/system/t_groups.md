# Groups

A group is a standing club of climbers with posts and events. This part is thirteen database tables.

Words used here: the **owner** runs the group. A **manager** is the owner or a moderator. An **active** member has joined.

## What it does

### `groups`

One row is one group.

| Columns | What they mean |
|---|---|
| `name`, `blurb`, `location`, `disciplines` | Name (required), description, place, kinds of climbing. |
| `area_id`, `lat`, `lng`, `area_region`, `area_place`, `region`, `search_text` | Catalog area, its position and state (filled by the database), and the text search reads. |
| `visibility` | `public` (default) or `private`. |
| `policy` | Who may join: `open` (default), `approval`, `trust`. |
| `event_policy` | Who may host events: `anyone` (database default) or `mods`. The app creates groups with `mods`. |
| `invite_policy` | Who may invite: `members` (default) or `mods`. |
| `join_questions` | At most 5 questions, 200 characters each; a choice has 2 to 8 options of 80 characters. |
| `rules` | At most 10, title 100 characters, details 600. |
| `links` | At most 4, label 40 characters, secure addresses up to 300. |
| `welcome_text` (600), `announcement` (300), `mod_title` (24) | Custom texts. |
| `accent`, `avatar_url`, `cover_url` | Colour (six hex digits) and pictures from the app's own photo store. |
| `created_by`, `created_at`, `moderation` | Creator, time, and `visible`, `held` or `removed`. |

### `group_members`

One row per group and climber: `role` (`member`, `moderator`, `owner`), `status` (`pending`, `invited`, `active`), `joined_at`, `invited_by`, `rules_agreed_at`, `id`. Once the row exists, its group, its climber and who invited them never change (`group_members_lock_identity()`, 0699); accepting, approving and changing a role change only the rest.

### `group_member_prefs`

A member's own settings: `notify` (`all`, `highlights` which is the default, `off`) and `last_seen_at`.

### `group_posts`

`id`, `group_id`, `author`, `body` (1 to 4,000 characters), `photos` (at most 8), `photo_alts` (picture descriptions), `pinned`, `pinned_at`, `edited`, `topic` (`partner`, `conditions`, `gear`, `beta`, `trip`, `question`), `created_at`, `moderation`.

### `group_post_reactions` and `group_post_saves`

A reaction is one per climber per post (1 to 32 characters). A save is a private bookmark: `post_id`, `user_id`, `created_at`.

### `group_events`

`id`, `group_id`, `host`, `title` (1 to 120), `event_date`, `event_time` (40), `location` (200), `descr` (2,000), `capacity` (0 to 500; 0 is no limit), `repeat` (`weekly`, `biweekly`, `monthly`), `series_id`, `area_id`, `moderation`, `created_at`.

### `group_event_invites` and `group_event_rsvps`

An invite is `event_id`, `invitee`, `invited_by`, `created_at`. You cannot invite yourself. A reply is `event_id`, `user_id`, `status` (`going` or `waitlist`), `created_at`, `promoted_at` (when moved off the waitlist).

### `group_join_answers`, `group_join_declines`, `group_bans`, `group_reports`

- Answers: a copy of the questions and what was answered (at most 5).
- Declines: the message (1 to 500 characters) to someone turned down, `declined_by`, `declined_at`.
- Bans: `group_id`, `user_id`, `banned_by`, `reason` (300), `created_at`.
- Reports to a group's managers: `target_kind` (`post`, `comment`, `member`), `target_id`, `reported_user`, `reporter`, `reason` (80), `detail` (1,000), `snapshot` (2,000), `status` (`open`, `resolved`, `dismissed`), `resolved_by`, `resolved_at`.

## Step by step

**Creating**: the app inserts the group; a trigger (an automatic database step) adds the creator as owner.

**Joining**

1. `join_group()` checks the group is public, you are not banned or already listed, and you agreed to any rules.
2. An open group makes you active. Otherwise your answers are checked (required ones, 1,000 characters each) and you are pending.
3. Managers get an alert. They approve, or decline with an optional message. Approval sends a notice.

**Inviting**: a manager, or any member if the group allows, adds an `invited` row. The climber accepts, agreeing to rules if there are any.

**Posting**: a member writes; the database screens the words and can hold the post. The author edits; a manager pins or deletes.

**Events**

1. The host creates one date or a series, and is marked going.
2. A reply is set to `going`, or `waitlist` if full.
3. When a going person withdraws, or the limit rises, the earliest on the waitlist move up.
4. Cancelling tells the others who had replied, once for a whole series.

**Removing**: `ban_group_member()` deletes the row and records the ban. `transfer_group_ownership()` makes a member owner and the old owner a moderator.

## States and edge cases

- Reading gets the newest 400 posts across your groups and up to 500 events.
- Discover needs sign-in, lists public groups you have not joined, 20 at a time (at most 50), within 100 miles by default when a place is picked.
- "This event has ended": no replies or invites once the date is before yesterday (world time).
- The owner cannot leave: "You run this group, so you can’t leave it — delete it from Group settings instead."
- Leaving drops your replies to the group's coming events, except ones you were invited to.

## Rules

| Table | Read | Write |
|---|---|---|
| `groups` | Public groups: anyone. Private: members and invited. | Create as yourself; change: managers; delete: owner |
| `group_members` | Your own row, rows you invited; active members see active rows; managers see all | Join yourself, invite, accept, approve; owner changes roles; leave, or removal by a manager |
| `group_member_prefs` | Owner | Owner, while a member |
| `group_posts` | Members | Write: members. Edit: author. Pin, delete: managers (author can delete) |
| `group_post_reactions` | Members | Your own |
| `group_post_saves` | Owner | Your own |
| `group_events` | Members and invitees | Create per `event_policy`; edit: host; cancel: host or manager |
| `group_event_invites` | Invitee and anyone who can read the event | Members invite; sender or invitee removes |
| `group_event_rsvps` | Anyone who can read the event | Reply and withdraw yourself |
| `group_join_answers` | The asker, managers | Only the join function |
| `group_join_declines` | The climber, managers | Written by the decline function; the climber dismisses |
| `group_bans` | Managers | Only the ban functions |
| `group_reports` | Reporter; managers, unless the report is about them | Members file; those managers resolve |

- Held or removed groups, posts and events are seen by their maker and admins only.
- Restricted accounts (suspended or banned) cannot create, join, post, react, reply or change these.
- Private groups only take event invites for their own members. A climber who blocked you cannot be invited.
- Outsiders see a public group's coming events only through `upcoming_group_events_in_area()`, without host, meeting spot or description.

## Reads and writes

- All thirteen tables, through `lib/db-groups.js`; posts are also read by `lib/db-comments.js`.
- Comments on posts and events live in `comments`.
- Pictures in the photo store; `user_notices` and `push_outbox` for alerts; `user_reports` and `moderation_actions` when screening holds something; the `screen-content` background function.

## What else changes

- Invites and join requests send phone alerts. Cancelled events and approvals write notices.
- Member counts come from `group_member_counts()`.
- Deleting a group removes everything under it. Deleting a catalog area unlinks groups and events. Deleting an account removes their memberships, posts, events, replies and reports.

## Limits and known gaps

- If a later owner deletes their account, nothing here appoints a new one.
- Not confirmed: what the `trust` join setting does differently from `approval`; the database treats them alike.

## Where the code is

- `lib/db-groups.js`: `createGroupRow()`, `updateGroupSettings()`, `inviteToGroup()`, `acceptGroupInvite()`, `approveGroupMember()`, `createGroupPost()`, `createGroupEvents()`, `rsvpGroupEvent()`, `fileGroupReport()`, `useDiscoverGroups()`
- `SUPABASE_FUNCTIONS.sql`: `join_group()`, `decline_group_request()`, `ban_group_member()`, `transfer_group_ownership()`, `discover_groups()`, `group_event_fill_from_waitlist()`
