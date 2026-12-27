# Groups

This code runs climbing groups: finding one, joining it, its posts and reactions, its events, and the tools its organizers use. A **group** has one owner, any number of moderators, and members. Owner and moderators together are its **managers**.

## What it does

All of it is in `lib/db-groups.js`.

**Finding and reading groups**

- `useMyGroups(userId)`: every group I have a row in: joined, asked to join, or invited to.
- `useGroupById(userId, groupId)`: one group, opened from a link, Discover or a notification.
- `useDiscoverGroups(userId, filters)`: groups to join, 20 at a time (`DISCOVER_GROUPS_PAGE`). Search box, state, distance from a place and three sorts: recommended, most active, most members.
- `useDiscoverGroupFacets(userId)`: the numbers for the filter chips: groups per state, kinds of climbing, total.
- `refreshGroupDiscovery()`: tells the Discover lists to read again.

**Creating and editing**

- `createGroupRow(userId, fields)` and `updateGroupSettings(groupId, fields)`: name, about, place, kinds of climbing, colour, pictures, welcome text, announcement, links, a name for moderators, who may join, who may invite, who may host events, public or private, membership questions, rules.
- `setGroupVisibility()`, `deleteGroupRow()`, `transferGroupOwnership()`.

**Membership**

- `joinGroupRow()`: join an open group. `joinGroupViaRpc()` and `requestToJoinGroup()`: join a group with rules, or ask to join one that approves members.
- `inviteToGroup()`, `acceptGroupInvite()`, `withdrawGroupInvite()`, `withdrawGroupJoinRequest()`, `leaveGroupRow()`.
- `useMyGroupInvites()`: invites waiting for me. `useMyGroupDeclines()`: messages left when a request of mine was declined.
- For managers: `useGroupJoinRequests()` (with the answers given), `approveGroupMember()`, `approveAllGroupRequests()`, `declineGroupRequest()`, `removeGroupMember()`, `setGroupMemberRole()`, `banGroupMember()`, `unbanGroupMember()`, `useGroupBans()`.
- `useMyGroupPrefs()` and `setGroupPrefs()`: alerts for a group (`all`, `highlights` or `off`) and when I last looked.

**Posts**

- `useGroupFeed(groupIds)`: the newest 400 posts across my groups (`GROUP_FEED_MAX`), with reactions. Live.
- `createGroupPost()`, `updateGroupPost()` (edit or pin), `deleteGroupPost()`, `setGroupPostReaction()`.
- `useMyGroupPostSaves()` and `setGroupPostSaved()`: saved posts.
- `removeGroupComment()`: a manager takes down a comment.
- `fileGroupReport()`, `useGroupReports()` (the newest 200 open), `closeGroupReport()`: reports to the group's own managers.

**Events**

- `useGroupEventsFor(groupIds)`: events of my groups, up to 500, soonest first. Past the limit the oldest drop off.
- `useUpcomingGroupEventsInArea(areaId)`: up to 8 coming events of public groups at a crag or anywhere under it.
- `createGroupEvents()` (one or a whole series), `updateGroupEvents()`, `deleteGroupEvent()`, `deleteGroupEvents()`.
- `rsvpGroupEvent()`: going, or not. `inviteToGroupEvent()`, `declineGroupEventInvite()`, `useMyEventInvites()` (30 newest).

## Step by step

**Creating a group.**
1. The app makes the group's id itself, then writes one `groups` row.
2. The database adds the creator as owner, fills in the map point and state from the chosen area, and screens the words.
3. The app does not ask for the row back, because a private group would be refused at that moment.

**Joining.**
1. An open public group with no rules: one row, active at once.
2. With rules: the climber must agree first. The database refuses otherwise: "Please agree to the group’s rules".
3. A group that approves members: a waiting row is written with the answers to its questions. A needed answer left blank is refused with "Please answer: …".
4. Managers get a phone alert, "Asked to join …".
5. Approving tells the climber "You’re in …". Declining with a message (500 letters at most) leaves it for them to read.

**Going to an event.**
1. *Going* writes one row. The database, not the phone, decides whether it is a spot or the waitlist.
2. The answer comes back so the message is true.
3. When somebody drops out, or the limit is raised, the first on the waitlist moves up.
4. An event that is over refuses: "This event has ended".

**Posting.**
1. Photos are already uploaded. The post is written with their addresses.
2. If the post is refused, those photo files are removed.
3. The database holds the post back if its words match the blocked list; otherwise it is sent on to the screening job.

## States and edge cases

- **A failed read** is an error, so a screen never says "no groups" when the read failed. One exception: if only the member count fails, the count is left out rather than shown as 0.
- **A group I may not read** (private, or gone) answers nothing.
- **Search** waits 250 thousandths of a second after typing. The old list stays while the next one loads.
- **Asked or joined twice** is not a failure. `joinGroupViaRpc()` then answers "already".
- **A refused change** comes back from the database as "nothing changed", with no error. Most functions here ask for the changed row back and raise a plain sentence when it is missing.
- **The host's own "going"** may fail after an event was made. The event stands, and the caller is told which part did not save.
- **A series** is saved all or nothing: "Not every date was saved — try again."
- **Yesterday's events** still come back, for time zones; the screen drops them.
- **Freshness.** 5 minutes for events at an area, 60 seconds for the rest. The feed refreshes 0.3 seconds after a live change.

## Rules

**Who can see**

- A public group's page: anyone. A private group: its members and people invited.
- Members, posts, reactions and events: members only. An invited climber can also read the event they were invited to.
- Outsiders see a public group's member count, not its names. At a crag they see an event's title, date, time, area and group, never the host, meeting spot or description. A banned climber does not see them.
- Requests, answers and bans: managers. Reports: managers and the person who reported, but not a manager who is the one reported.

**Who can do what**

- Settings: managers. "Only the group’s organizer or a moderator can change its settings."
- Deleting a group, handing it over, making moderators, banning a moderator: the owner.
- The owner cannot leave: "You run this group, so you can’t leave it — delete it from Group settings instead."
- Only a post's author edits it. Its author or a manager deletes it. Only managers pin.
- Only an event's host edits it. The host or a manager cancels it. Who may host is the group's setting: anyone, or managers.
- Handing over leaves the old owner as a moderator. The new one must be an active member with an account in good standing.
- A banned climber cannot rejoin: "You can’t join this group". A private group: "This group is invite only".
- A suspended account cannot post, join, invite or create.

**Limits**

| What | Limit |
|---|---|
| Rules | 10, titles 100 letters, details 600 |
| Membership questions | 5, 200 letters each; 2 to 8 choices of 80; answers 1,000 |
| Links | 4, https only, names 40 letters |
| Welcome / announcement / moderator name | 600 / 300 / 24 letters |
| Post | 4,000 letters, 8 photos |
| Event | title 120, description 2,000, place 200, up to 500 spots (0 means no limit) |
| Report | reason 80, detail 1,000 letters |
| Ban reason | 300 letters |

## Reads and writes

- `groups`: read and written.
- `group_members`: read and written. Its `status` is `pending`, `invited` or `active`; its `role` is `member`, `moderator` or `owner`.
- `group_join_answers`: read here, written by the join function. `group_join_declines`: read here, written when a request is declined.
- `group_bans`: read here, written by the ban functions.
- `group_member_prefs`, `group_post_saves`: my own rows, read and written.
- `group_posts` and `group_post_reactions`: read and written.
- `group_reports`: read and written.
- `group_events`, `group_event_rsvps`, `group_event_invites`: read and written.
- `areas`: the name of the area a group or event is at.
- `comments`: marked removed by `remove_group_comment`.
- The `topo-photos` file store: a picture nobody uses any more is deleted after a group, post or picture change.
- Live updates: the feed listens to `group_posts` and `group_post_reactions`.
- Database functions: `discover_groups`, `discover_group_facets`, `group_member_counts`, `join_group`, `decline_group_request`, `ban_group_member`, `unban_group_member`, `transfer_group_ownership`, `remove_group_comment`, `upcoming_group_events_in_area`, `my_unused_photos`.
- The content screening job. This file does not call it; the database sends each new or edited group, post and event to it.

## What else changes

- **Alerts from the database**: a group invite, a request to join, an approval, a cancelled event (to everyone going or waiting, and the host).
- **Leaving or being removed** drops that person's *going* on coming events, unless they hold their own invite. That can move the waitlist up.
- **Deleting an event** deletes its invites, so the bell stops asking about it.
- **A post taken down** by the safety team disappears from open screens at once.
- **A blocked word** holds a group, post or event and files an automatic report for the Review desk.
- **After a write**, the lists that show the same thing are asked to read again. A new post also refreshes the comment alerts.

## Limits and known gaps

- The feed holds the newest 400 posts across all my groups together. Older posts still exist but are not in it, so one busy group can push out a quiet one's.
- Looks wrong: `deleteGroupRow()` says "Only the person who created this group can delete it." The database lets the current owner delete it, who may not be the creator after a hand-over (`lib/db-groups.js` line 284).
- `setGroupVisibility()` and `setGroupMemberRole()` raise only "not permitted" when refused.
- `joinGroupViaRpc()`, `declineGroupRequest()`, `banGroupMember()`, `unbanGroupMember()`, `transferGroupOwnership()`, `removeGroupComment()` and `setGroupPostReaction()` do not refresh anything themselves; the screen that calls them has to.
- A saved post that has fallen out of the 400 is still saved, but this file has no read that would fetch it.

## Where the code is

- `lib/db-groups.js`: every function above. `groupToClient()` turns a stored row into the shape the screens use.
- `lib/live.js`: `useLiveQuery()`.
- `lib/db-photo-files.js`: `removeUnusedPhotoFiles()`.
- `lib/db-comments.js`: comments on posts and events.
- `lib/save.js`: `saveChange()`, which shows a failure in words.
- `ClimbMatch.jsx`: where the Groups screens call it.
