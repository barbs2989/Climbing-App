# Lists and trip plans

This is the code that saves two things a climber makes: their own lists of climbs, and their own day-by-day plans for a route. It also reads the lists other climbers share. It is one file, `lib/db-lists.js`. The built-in "My Objectives" list is not here: it is kept in its own table by other code.

## What it does

**Lists.**

- `useMyLists(userId)`: all of your lists, oldest first, with name, icon, description, the climbs in order, and whether the list is shared.
- `createListRow(userId, fields)`: makes a list and returns it.
- `updateListRow(rowId, fields)`: changes only the parts it is given: name, icon, description, climbs or the shared switch. Sending only what changed stops an old copy from undoing an edit made elsewhere.
- `deleteListRow(rowId)`: deletes one of your lists for good.
- `usePublicLists(userId)`: a climber's shared lists, for their profile. It asks for shared ones only, so your own profile does not show your private lists as if others could see them.
- `useSharedList(listId)`: one list opened from a shared link (`?list=`).

**Trip plans.** The code calls a trip plan an "itinerary": a plan split into days.

- `useMyItineraries(userId)`: all your saved plans, one per climb.
- `saveItineraryRow(userId, routeId, itinerary)`: saves a plan, replacing the earlier one for the same climb.
- `deleteItineraryRow(userId, routeId)`: deletes it.

## Step by step

**Making a list.**

1. The screen shows the new list straight away.
2. `createListRow` adds a row to `user_lists`. A blank description is stored as nothing.
3. The database checks the name and description against its word list. A match sets the list to "held", so only its owner and an admin can read it. Otherwise the text is passed to the content screening job.
4. `my-lists`, `public-lists` and `shared-list` are read again.
5. If the save fails, the list leaves the screen and the message starts "Couldn’t save that list".

**Changing or deleting a list.** Both show on screen first. A failed change puts the list back and says "Couldn’t save that change"; a failed delete puts it back in its place and says "Couldn’t delete that list". A list that has no stored row yet cannot be deleted: "That list is still saving. Try again in a moment."

**Opening a shared link.**

1. `useSharedList` asks for the list by its id.
2. A shared list comes back whole.
3. A private, held or deleted list comes back as nothing. The code cannot tell which.
4. A failed read is an error, which is kept apart from "nothing".

**Saving a trip plan.**

1. The plan shows on the page at once.
2. `saveItineraryRow` writes one row for this climber and this climb in `user_itineraries`.
3. If no row comes back, the save counts as failed: "That didn’t save — try again." The page puts the earlier plan back.
4. The plans are read again, and that read is copied to the phone for use with no signal.

## States and edge cases

- **Failed or empty.** List reads throw when they fail, and give an empty list when there are none. `useSharedList` gives `null` for "not public, or gone".
- **No signal.** This file keeps no copy of lists on the phone. Trip plans do have one: every good read is stored on the device under the account's id, and used when the network read fails. If plans were never stored for this account, the error stands. An account that was read and had no plans correctly shows none.
- **Empty plans.** A stored plan with no days is skipped when reading.
- **Guest.** Your own lists and plans need an account. The screen keeps a guest's plan for the visit and says "Plan kept for this visit — sign in to save it to your account". A guest can read shared lists.
- **Deleting a plan that was never stored** counts as success, because a plan made before signing in was never on the account.
- **No database.** The writes return nothing and do not throw.
- **Freshness.** Answers count as fresh for the app's usual 60 seconds. A write refreshes them at once.

Limits: a list name cannot be blank; a description is 500 characters at most; one stored plan must be under 65,536 bytes. The database has no limit on how many lists a climber has, how many climbs are in one, or how long a name is.

## Rules

- You can read your own lists and any list with `shared` on. This holds for guests too.
- Only the owner can add, change or delete a list. A suspended or banned account cannot add or change one, but it can delete.
- A held or removed list can be read only by its owner and an admin. A climber cannot change that mark: "content is taken down or restored only through ClimbMatch Safety".
- Trip plans are private. Only their owner can read or write them. Sharing a plan with a crew is a separate action that copies it to the crew.
- A refused list delete says "That list wasn’t deleted — try again."

## Reads and writes

| Place | Use |
|---|---|
| `user_lists` | Reads, adds, changes and deletes lists |
| `user_itineraries` | Reads, saves and deletes trip plans |
| The phone's own storage (`climbmatch-offline`) | A copy of your trip plans, per account |

No database function, file store, background function or outside service is called by this file. The database itself hands list text to content screening.

## What else changes

- A shared list shows on the climber's profile and opens from its link.
- Turning sharing off, or deleting the list, makes its link show nothing on the next read.
- When the database holds a list, it files an automatic report for the Safety team.
- Deleting an account deletes its lists and plans.

## Limits and known gaps

- Changing one list from two devices keeps the last climb order sent; the two orders are not merged.
- This file does not check the shape of a plan. A plan without days would be stored and then skipped when read.
- `route_ids` is a plain list of ids, not tied to the routes table, so the database does not take a climb out of lists when it leaves the catalog.
- A deleted list cannot be brought back.

## Where the code is

- `lib/db-lists.js`: all of the functions above. Screens import it through `lib/db.js`.
- `lib/db-shared.js`: `orOfflineExact()`, which uses the phone's copy when a read fails.
- `lib/offline.js`: `cacheItineraries()` and `cachedItineraries()`.
- `ClimbMatch.jsx`: `onCreateList`, `onUpdateList`, the delete with its undo, and the plan save.
