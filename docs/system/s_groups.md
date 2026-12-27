# Groups

A group is a club of climbers with a page of its own: posts, events, members and rules. You find groups by place or type of climbing, join them, and plan meet-ups. Groups open from the Menu.

## What it does

**The Groups screen** (`src/components/GroupsTab.tsx`) shows how many groups you are in, your next event, and "+ Create group". It has three tabs.

- *Your groups*: your next event, requests you are waiting on (with Cancel), group invites, then all your groups with the latest post first. With more than five groups there is a search box. Below are recent posts (three, then up to 15), suggestions if you are in fewer than three groups, and links to *Your posts* and *Saved posts*. A group row can say "3 new" or, for its managers, "2 to review".
- *Events*: "All" or "Going". Coming events in all your groups, those you are going to first.
- *Discover*: search by name, discipline, state or city; tap a discipline; pick a state; or search "Near a place" within 25, 50, 100 or 250 miles. With a zip code on file it opens on groups near you. Sort by Recommended (or Nearest), Most active or Most members.

**A group's page** has its photo, name, join button, "+ Invite", an announcement if there is one, and four tabs.

- *Discussion*: write a post with an optional topic (Partner wanted, Conditions, Gear swap, Beta, Trip report, Question) and up to 8 photos. Posts can be filtered by topic and sorted by Most relevant, Recent activity or New posts. Ten show, then ten more. Pinned posts come first. Each post has Like (hold for other reactions) and comments.
- *Events*: coming events, then past ones, and "+ Create event".
- *Members*: everyone, seven at first, with search. "Form a crew from this group" invites up to 11 members to a new crew. Managers also see join requests and the ban list.
- *About*: description, public or private, who can join, place, disciplines, links, rules, event notifications On or Off, and "Report this group".

**An event** shows its day, time, place, forecast, host, who is going and how many spots are left. You can RSVP, join the waitlist, invite someone, "Form a crew from who's going", and write in its thread.

**A post's "⋯" menu:** Save, Pin (managers), Edit (yours), Delete or Remove, Report, Block.

## Step by step

**Creating a group**

1. Tap "+ Create group". Only the name is required.
2. Optional: where it climbs, home town, cover and avatar, colour, announcement (300 characters), welcome message (600), up to 4 links, a name for moderators (24), disciplines and a description.
3. Choose Public or Private, and for a public group "Open to all" or "Approval required".
4. With approval you can ask up to 5 questions, written or multiple choice (2 to 8 choices).
5. Add up to 10 rules, and choose who can invite and who can create events.
6. The group is saved in `groups`. The database makes you its owner.

**Joining**

1. An open group lets you in at once. If it has rules, you must agree first.
2. A group with approval shows its questions. Your request waits as "pending". Its managers get a phone alert.
3. A manager approves or declines, and can write a short message when declining.
4. Approved climbers get a notice: "You're in …".
5. A private group can only be joined by invitation.

**Posting**

1. Tap Post. The box empties and "Posting…" shows.
2. Photos have their location removed and are uploaded first, then the post is saved.
3. If it fails, everything is put back: "Couldn't post that — it's back in the box. Try again."

**Creating an event**

1. Give a title and a date from today on. Time, place, meeting spot, details and a cap on numbers are optional.
2. It can repeat: weekly makes 10 events, every two weeks makes 8, monthly makes 6. Each can be cancelled on its own.
3. You are added as going. The host can later change the event and, if wanted, all later ones. Their dates stay.

**When an event is full**

1. The database counts who is going. If the cap is reached, you go on the waitlist.
2. When someone drops out or the cap is raised, the first in line is moved in and sees "A spot opened".

## States and edge cases

- **Loading:** "Loading your groups…", "Loading posts…", "Loading events…", "Finding groups…".
- **Failed:** "Couldn't load your groups just now, so this is not an empty list."; "Couldn't load posts from your groups just now."; "Couldn't load this group's events just now."
- **Empty:** "You haven't joined a group yet.", "No posts yet. Start the conversation.", "Nothing on the calendar in your groups yet.", "No groups match yet" with "+ Start a group".
- **Not a member:** "Only members can read the discussion — join to see what's being posted." You also cannot see the events or who is in it, only how many.
- **Guest:** public groups can be browsed. Joining says "on this device — sign in to keep it".
- **Few groups nearby:** if fewer than 5 are within 100 miles of your zip, the search reaches 250.
- **A place with no map position:** the page says it cannot measure distance from it.
- **Names failed to load:** the member count is right, the names are not, and the page says so.
- **Forecast:** shown only for an event 0 to 6 days away at a place in the catalog.
- **You run the group:** you cannot leave it. Delete it, or hand it to another member; you then become a moderator.
- **Taken down:** a post under review shows only to its author, with Appeal.

## Rules

- Posts, events and member lists are for members. Someone invited to a single event can read that event.
- Only the author edits a post. The author or a manager can delete it. Only managers pin.
- Only the host edits an event. The host or a manager can cancel it, and everyone going is told.
- Moderators can remove and ban ordinary members. Only the owner can appoint moderators or remove one.
- A banned climber cannot ask to join again until the ban is lifted. A ban reason has at most 300 characters.
- For a private group, only its members can be invited to an event.
- You cannot RSVP to an event that has ended.
- A post has at most 4,000 characters. An answer to a join question has at most 1,000, and a decline message 500.
- A suspended account cannot post, join or edit.
- Names, descriptions, posts and events are checked for banned words as they are saved.

## Reads and writes

- `groups`: the group and its settings. `group_members`: who is in it, invited or waiting, and their role.
- `group_posts`, `group_post_reactions`, `group_post_saves`: posts, reactions and saved posts. `comments`: comments on posts, and the event thread.
- `group_events`, `group_event_rsvps`, `group_event_invites`: events, who is going or waiting, and invites.
- `group_join_answers`, `group_join_declines`: answers to questions, and decline messages.
- `group_member_prefs`: event notifications on or off, and when you last looked.
- `group_bans` and `group_reports`: bans, and reports sent to a group's managers. `user_reports`: reports sent to ClimbMatch.
- `profiles`, `connections`, `blocked_users`: names, friends to invite, and hidden people. `areas`: places. `profile_zips`: where your nearby search starts.
- `topo-photos`: the public file store that also holds group and post photos.
- `user_notices` and `push_outbox`: notices and phone alerts.
- Database functions: `discover_groups`, `discover_group_facets`, `group_member_counts`, `join_group`, `decline_group_request`, `ban_group_member`, `unban_group_member`, `transfer_group_ownership`, `remove_group_comment`, `upcoming_group_events_in_area`.
- Background functions: `screen-content` can look at new text and photos, and `send-push` delivers alerts.
- Outside: a weather service gives the event day's forecast.

## What else changes

- Notifications: a new event in your group (once for a series), a reminder from the day before an event you are going to, a spot that opened, new messages in that event's thread from the day before, and a cancelled event.
- With event notifications Off, new events, reminders, opened spots and thread messages from that group are silent.
- Invites and join requests raise the Requests count.
- An event you are going to shows on the Calendar and under "Coming up" in Messages. An event in a public group shows on Crews: Find when someone searches that area.
- Leaving a group removes you from its coming events, unless you were invited to one personally.
- Deleting a group removes its members, posts, events and requests.

## Limits and known gaps

- The app reads at most the 400 newest posts across all your groups, and 500 events.
- Naming someone with @ in a post does not alert them. In a comment it does.
- A new post sends no phone alert. The "new" count appears when you open the app.
- A place typed by hand is found by state and by name, not by distance.
- A repeating series ends after its set number of events. The host can add more.

## Where the code is

- `src/components/GroupsTab.tsx`: the screen. `ClimbMatch.jsx`: the group's page, its settings form and the event sheet, with `groupJoinTap()`, `renderPost()` and `groupEventRow()`.
- `src/components/GroupDiscussionTab.tsx`, `src/components/GroupEventsTab.tsx`, `src/components/GroupMembersTab.tsx`, `src/components/GroupAboutTab.tsx`: the four tabs.
- `src/components/GroupEventForm.tsx`, `src/components/GroupEventPlace.tsx`, `lib/eventSeries.js`, `lib/eventForecast.js`: events.
- `src/components/GroupPlaceFields.tsx`, `src/components/GroupPhotoFields.tsx`, `src/components/GroupCustomizeFields.tsx`, `src/components/GroupJoinQuestionsEditor.tsx`: parts of the settings form.
- `lib/groupRules.js`: `groupCanHostEvent()`, `groupJoinPath()`, `cleanGroupLinks()`.
- `lib/db-groups.js`: the database calls.
