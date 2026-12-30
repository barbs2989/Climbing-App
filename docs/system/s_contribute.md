# Add or fix info

This is how climbers improve the catalog: correct a climb, add a missing one, add an area, say something is in the wrong place, or flag what looks wrong. Nothing a climber sends changes a page until ClimbMatch has checked it, apart from a sun vote.

## What it does

**Add or fix info on a climb** (`src/components/SuggestFix.tsx`). A form with every detail of the climb, in groups: Basics, Protection & gear, Bouldering, Approach & descent, Conditions & character, Logistics. Only groups and boxes that fit that kind of climb show. Buttons at the top jump to a group.

- Each row shows the name of the detail, what is on the app now, and a mark for how sure we are of it. Tap to open it.
- "Fill in 4 missing" opens every empty box in a group.
- "Start from this text" copies the current text so you can edit it.
- Pitches, rappels, waypoints, camps, ways in, the rack and the trip plan have their own editors. Waypoints can be placed on a map. A way in can carry a GPX track.
- The last group is about the crag, wall or peak, and changes every climb on it.
- "Why" is a box at the end. "Climbed it? Log a trip report instead →" goes to the log form.

**Add or fix info on an area** (`lib/AreaSuggestFix.jsx`). About, approach, walking time, parking note and pin, rock, the way it faces, best months and elevation.

**Add a climb** (`lib/AddRoute.jsx`). Pick the discipline, the place and the name, and the form fits itself to that kind of climb. A bar shows how complete it is. Only the basics are required.

**Add an area** (`lib/AddArea.jsx`). A name, what it is (crag, wall or boulder; peak; or an area that holds others), an optional description and an optional position from your phone or the map.

**Wrong place?** (`lib/AreaWrongSpot.jsx`, opened for a climb by `lib/RouteWrongSpotButton.jsx`). Say in your own words where a climb or an area belongs.

**Flag** (`lib/FlagRouteInfo.jsx`). Say that something looks wrong when you do not know the right value.

**Sun on this route** (`src/components/SunCorrect.tsx`). "More sun than shown", "About as described" or "More shade than shown", with a note.

**Your contributions** (`src/components/Contributions.tsx`), opened from the Menu. Everything you sent, with its state: "Awaiting review", "Added — live" or "Not applied", and the reason if it was turned down.

## Step by step

**Correcting a climb**

1. Open the form, change one or more details, and tap "Submit 3 updates". The button counts them.
2. Only real changes are sent. If a box says the same as the app, it tells you so.
3. Each change is one row in `contributions`, saved as "pending".
4. You see "Thanks — 3 sent for review".
5. On the page, your change shows to you as "Awaiting review", with "Take back".
6. ClimbMatch checks it on the Review desk. If it is approved, the database puts the value on the page. If not, you get a notice with the reason.
7. Sending the same detail again replaces your waiting one.

**Correcting a locked detail.** A detail we are sure of is locked. You can still enter the right value, but you must say why, in at least 10 characters, and only the owner can approve it. A climb's name and discipline cannot be edited when locked. Use "Flag it".

**Removing something.** Clearing a list, or sending fewer rows, also needs a reason of at least 10 characters.

**Adding a climb**

1. Choose the discipline.
2. Find the place: search, or go down from country to state to crag (`src/components/DbAreaPicker.tsx`, `src/components/DbAreaLevel.tsx`). A climb can only go in a place that holds no smaller areas.
3. Type the name. From three letters the app shows possible matches: "If it's the same line, add your beta there instead."
4. Fill in what you know, and tick that it is accurate.
5. It waits for review: "Other climbers won't see it until it's reviewed. You'll get a notification either way."
6. When it is approved, the notice opens its page, where you can log it and add photos.

**Adding an area** works the same way. Similar names are shown first: "Already in the catalog? Open it rather than adding it twice."

**Sending a sun vote.** It replaces any earlier vote you gave on that climb, and counts straight away.

## States and edge cases

- **Guest:** nothing is sent. Adding a climb opens sign-in. For an area: "Log in to add an area — nothing was sent". For Wrong place: "Sign in to send this. Nothing was sent."
- **Failed:** what you typed stays. "Not sent" lists each detail with its reason, and says how many others went through.
- **Closing with changes:** "Discard your edits? What you typed has not been sent."
- **A box that cannot be read:** a red line under it, and the button says "Fix the marked field to submit". Examples: a waypoint with only one half of its position, a camp with no name, a permit link without https://.
- **A parking pin far away:** more than 15 km from the crag, the form asks you to check it. It can still be sent.
- **Place lists failed to load:** "Couldn't load the state list — this is not a claim the catalog is empty."
- **Location refused:** "Couldn't get your location — you can leave it out."
- **Your contributions:** "Loading your contributions…", "Nothing yet — add a climb or suggest a fix on any route…", or "Couldn't load your contributions, so this is not the full list. Anything you sent is safe."
- **Editing paused:** a notice at the top gives the reason and "Appeal".

## Rules

- **Edits:** at most 20 in 24 hours, or 5 for an account less than 7 days old. Taking an edit back does not give the turn back.
- **New climbs and areas:** at most 5 in 24 hours together, or 2 for an account less than 7 days old.
- **Flags:** at most 5 in 24 hours, 5 to 1,000 characters each. A second flag on the same detail replaces your open one.
- Over a limit you see, for example, "You've suggested a lot of edits today — try again tomorrow."
- **Wrong place:** 10 to 400 characters. **Area:** a name up to 120 characters and a description up to 1,500.
- **Other details:** up to 20 lines, a label of 60 characters and a value of 300.
- Banned words are refused in new climbs, new areas and reasons.
- Only an edit that is still waiting can be taken back, and only by its sender.
- Turning an edit down can count against the sender. ClimbMatch can then warn, pause (90 days unless another length is set) or close someone's editing. A paused climber can still flag and appeal.
- Heights and distances are typed in your own units and stored in one.

## Reads and writes

- `contributions`: every edit, new climb, new area, wrong place claim and sun vote.
- `contribution_fields`: which details can be edited. `contribution_sends`: the daily count.
- `contribution_standing`: warnings and pauses.
- `route_flags`: flags.
- `route_field_confidence` and `route_field_evidence`: how sure we are of each detail, and what is locked.
- `routes` and `areas`: what is on the page now. They change only when an edit is approved.
- `profiles`: how old your account is. `user_notices`: the answer you get.
- `moderation_actions`: a record of each decision.
- Database functions: `file_route_flag`, `withdraw_my_field_edit`, `route_field_confidence_map`, `catalog_find_area` and `catalog_find_route` (for the reviewer), `approve_new_route`, `approve_new_area`, `approve_field_contribution`, `reject_field_contribution`.
- No file store is used by these forms.
- The map pickers use the app's map tiles. The browser's own location is read only when you tap the button.
- No background function is called.

## What else changes

- The Review desk gets a new item for each thing sent.
- An approved change shows on the page for everyone, with a mark that a climber's edit was checked.
- Approved work earns points on Ranks › Contributions: 10 for a climb, 2 for an edit or an area. A sun vote earns 1.
- A notice tells you when your work is approved or turned down.

## Limits and known gaps

- Photos cannot be added in the "Add a climb" form. They go on the climb's own page once it is approved.
- A climb cannot be added to a brand new crag in one go. The new area is checked first, and its climbs are added after.
- Nothing typed is kept if the app closes before you send it.

## Where the code is

- `src/components/SuggestFix.tsx`: the climb form. `lib/fieldHints.js`: the help text. `lib/objKeys.js`: the boxes for road, permits, times and the like, with `mergeObjEdit()`. `lib/editRows.js`: checks on rows and positions, with `coordProblem()`.
- `lib/AreaSuggestFix.jsx`, `lib/AreaWrongSpot.jsx`, `lib/RouteWrongSpotButton.jsx`, `lib/FlagRouteInfo.jsx`, `src/components/SunCorrect.tsx`: the smaller forms.
- `lib/AddRoute.jsx`, `lib/AddArea.jsx`, `src/components/DbAreaPicker.tsx`, `src/components/DbAreaLevel.tsx`: adding.
- `src/components/Contributions.tsx`: your list. `lib/SafetyNotices.jsx`: the paused notice.
- `lib/db-contributions.js` (`submitContribution()`, `withdrawMyFieldEdit()`), `lib/db-admin.js` (`submitNewArea()`, `submitAreaPlacementClaim()`), `lib/db-moderation.js` (`fileRouteFlag()`).
- `SUPABASE_FUNCTIONS.sql`: `guard_field_contribution` and `guard_contribution_status`, which hold the limits and the lock.
