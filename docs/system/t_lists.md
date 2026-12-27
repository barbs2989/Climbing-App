# Lists and trip plans

These two database tables hold a climber's own lists of climbs, and the trip plans (day-by-day itineraries) they save for a climb.

## What it does

**`user_lists`: one row per list.**

| Column | Meaning |
|---|---|
| `id` | the list's id |
| `user_id` | the owner |
| `name` | required, and not just spaces. No length limit in the table |
| `icon` | optional |
| `description` | optional, up to 500 characters. Blank is stored as empty |
| `route_ids` | the climbs in the list, in order. Starts empty. No limit in the table |
| `shared` | whether others may see it. Starts off |
| `created_at` | when made. Your lists are shown oldest first |
| `moderation` | `visible` (start), `held` or `removed` |

**`user_itineraries`: one saved trip plan per climber per climb.** `user_id`, `route_id`, `itinerary` (the day-by-day plan, under 65,536 bytes) and `updated_at`.

## Step by step

**Making or changing a list**
1. The climber creates a list or edits its name, description, climbs or sharing.
2. The app inserts or updates the row. Only the fields that changed are sent.
3. A list's name and description are compared with the blocked-word list before saving.

**Deleting a list.** The row is removed. If nothing was removed, the app says "That list wasn't deleted — try again."

**Seeing someone else's lists**
1. A profile reads that climber's lists that have `shared` on.
2. A shared list opened by its id is read on its own.

**Saving a trip plan**
1. The climber edits the plan on a climb.
2. The app writes it, replacing any plan already saved for that climb. A write that returns nothing says "That didn't save — try again."
3. Deleting the saved plan removes the row.

**Reading your plans.** The app reads all of yours, keeps only those with at least one day, and stores a copy on the device for use without signal.

## States and edge cases

- With no signal, your trip plans come from the copy on the device.
- A guest sees only shared lists and saves no plans.
- A `held` or `removed` list is seen only by its owner and admins.
- A suspended or banned account cannot make or change a list. It can still delete one. The plan table has no such restriction.
- A climb removed from the catalog can still be named in a list, since `route_ids` is a plain list with no link to the climbs table.

## Rules

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| `user_lists` | the owner; anyone if `shared` (unless hidden) | the owner | the owner | the owner |
| `user_itineraries` | the owner | the owner | the owner | the owner |

- Nobody else can see your trip plans through these rules, admins included.
- `moderation` changes only through ClimbMatch Safety: "content is taken down or restored only through ClimbMatch Safety".

## Reads and writes

- `user_lists`: your lists, shared lists on profiles and by link, list editing, reports and data export.
- `user_itineraries`: your saved trip plans, plus a copy on the device.
- Screening reads list names and descriptions.

## What else changes

- A list whose words match the blocked list is saved as `held` and a report is filed. Edits are screened again.
- A report on a `list` can hide it; three reporters hide it automatically. An author can appeal.
- A ban with "remove content" marks all their lists `removed`.
- Changing a list refreshes your lists, others' view of your shared ones, and the shared-list page.
- Deleting an account deletes its lists and plans.

## Limits and known gaps

- No limit in the table on the number of lists, the climbs in one, or the length of a name.
- A shared list is readable by anyone, including signed-out people and climbers you have blocked: the read rule does not check blocks.
- Turning `shared` off stops new reads. It cannot recall what someone already saw.

## Where the code is

- `lib/db-lists.js`: `useMyLists()`, `createListRow()`, `updateListRow()`, `deleteListRow()`, `usePublicLists()`, `useSharedList()`, `useMyItineraries()`, `saveItineraryRow()`, `deleteItineraryRow()`
- `SUPABASE_SCHEMA.sql`; `SUPABASE_FUNCTIONS.sql`: `screen_floor()`, `screen_after_insert()`, `report_content()`
