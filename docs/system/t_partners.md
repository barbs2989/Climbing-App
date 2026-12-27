# Partner listings

A listing is a climber saying "I want a partner here". This part is four database tables: listings for areas, listings for single climbs, each climber's home zip code, and the table that turns a zip code into a point on the map so that distance can be worked out.

## What it does

### `partner_areas`

One row is one climber listed at one area.

| Column | What it means |
|---|---|
| `id` | The row's own id. |
| `user_id` | The climber. |
| `area_id` | The area: a region, range, canyon, crag or peak. |
| `disciplines` | The kinds of climbing, from `trad`, `sport`, `toprope`, `aid`, `bouldering`, `alpine`, `mountaineering`, `scrambling`, `ice`, `mixed`. Default is an empty list. |
| `free_from`, `free_to` | The dates the climber is free. Both or neither; the end cannot be before the start. |
| `note` | A short line, at most 140 characters. |
| `created_at`, `updated_at` | When it was made and last changed. |

One climber can be listed once per area, and at most 30 areas.

### `route_partner_listings`

One row is one climber listed for one climb. This is for climbs that are not crag climbs. A sport, trad, top-rope, aid or bouldering climb can only be listed this way when it is filed on a peak; otherwise the climber lists at the crag.

| Column | What it means |
|---|---|
| `user_id`, `route_id` | The climber and the climb. One row per pair. |
| `free_from`, `free_to` | Dates, with the same rules as above. |
| `note` | At most 140 characters. |
| `created_at`, `updated_at` | Times. |

At most 30 listed climbs per climber.

### `profile_zips`

One row is one climber's home zip code: `user_id`, `zip` (five digits, and it must be in the zip table) and `updated_at`. Only the climber can read it. Others see a rounded distance, never the zip.

### `zip_centroids`

One row is one US zip code and the point at its middle: `zip` (exactly five digits), `lat` (-90 to 90) and `lng` (-180 to 180). It was loaded from US Census data by a one-off script. Anyone can read it.

## Step by step

**Listing yourself**

1. The climber taps "List me here" on an area, "List me for this ..." on a climb, or manages listings in Menu › Listed areas.
2. The one-tap button only adds a listing. If one already exists, it leaves its dates and note alone.
3. Editing a listing saves the whole row: climbing types, dates and note.
4. Before the row is stored, a database trigger (a check that runs on its own) looks at it. It stamps `updated_at`, enforces the limit of 30, and screens the note for blocked wording.
5. The app checks a row came back. If not, it says the listing was not stored.
6. Removing takes it off the screen at once and puts it back if the delete fails.

**Saving a zip code**

1. The climber types five digits. The app checks the zip table as they type, so an unknown zip is flagged on the field.
2. Saving adds or replaces the row. An unknown zip gives "We don't recognise zip code ..." and anything but five digits gives "A zip code is five digits."
3. A blank field deletes the row.

**Searching**

1. A signed-in climber searches an area, their own listed areas, or a set of climbs.
2. A database function gathers listings and other climbers' objectives.
3. Distance is measured from the searcher's point (rounded by the app to two decimals) to the other climber's zip point (rounded to one decimal). It is rounded up to the next 5 miles.

## States and edge cases

- A whole state, province or country cannot be listed: "a whole state, province or country is too broad — list yourself at a region, range, canyon, crag or peak inside it".
- A search of an area finds listings inside it, and listings on a parent area above it unless that parent is a state. Those from above are ordered after the rest.
- Dates whose end is before yesterday are hidden from other climbers; the listing itself stays.
- With no search point, distance is empty and no one is filtered by distance. With a point, climbers with no zip are left out.
- Radius runs from 10 to 500 miles, default 50. Results are at most 50.
- The area count is asked for at most 50 areas at once, and listings of others for at most 200 climbers.
- If your own listings cannot be loaded, the screen says so and hides the "List me" switches.

## Rules

| Table | Read | Add, change, remove |
|---|---|---|
| `partner_areas` | Owner only | Owner only |
| `route_partner_listings` | Owner only | Owner only |
| `profile_zips` | Owner only | Owner only |
| `zip_centroids` | Everyone, guests included | No rule allows it: the service key (the server's master key) only |

A restricted account (suspended or banned) cannot add or change a listing. It can still remove one. The zip table has no such restriction rule.

Refusals shown to the climber: "at most 30 listed areas", "at most 30 listed climbs", "that note can’t be posted — please reword it", "list yourself at the crag — partners for a crag climb are found by area".

What others can see goes only through functions, all for signed-in climbers:

- `partners_in_area()`, `partners_for_my_areas()`, `partners_by_objective()`, `partners_near()`: only discoverable, active climbers who have not blocked the searcher. Guests get "sign in to search for partners".
- `partner_areas_of_users()`: listings of chosen climbers, if discoverable and not blocking the reader.
- `partner_area_counts()`: how many are listed around each area, numbers only.

## Reads and writes

- `partner_areas`: read and written by the app; read by the search and count functions.
- `route_partner_listings`: read and written by the app; read by `partners_by_objective()`.
- `profile_zips`: written by the app; read by the owner and, inside functions, by partner search and the ranking boards.
- `zip_centroids`: read by the app to check a zip and by the same functions; written by `scripts/oneoff/load-zip-centroids.mjs`.
- The first three are part of the climber's data download.

## What else changes

- A listing puts the climber in searches for that area or climb. Listed climbers come first in the climb search.
- A saved zip makes the climber findable by distance and places them on local ranking boards.
- Listed areas are one input to the match score between two climbers.
- Deleting an area or climb removes its listings. Deleting an account removes all the climber's listings and zip.
- Bookmarking an area (`saved_areas`, in the Objectives part) does not list anyone, and removing a bookmark leaves a listing in place.

## Limits and known gaps

- Zip codes are five digits from a US file, so a Canadian climber cannot be placed by distance with this table.
- Old listings are not removed when their dates pass.
- Looks wrong: `partner_area_counts()` and `partner_areas_of_users()` do not leave out restricted accounts, while the search functions do (`SUPABASE_FUNCTIONS.sql` lines 6836 to 6884), so a count can include a climber the search hides.

## Where the code is

- `lib/db-partners.js`: `useMyPartnerAreas()`, `savePartnerArea()`, `addPartnerArea()`, `removePartnerArea()`, `useMyRouteListings()`, `saveRouteListing()`, `addRouteListing()`, `removeRouteListing()`
- `lib/db-profile.js`: `useMyZip()`, `useZipCentroid()`, `saveMyZip()`
- `lib/MyPartnerAreas.jsx`, `lib/PartnerSearch.jsx`, `lib/EditProfileScreen.jsx`
- `src/components/ListMeInAreaBox.tsx`, `src/components/ListMeOnRouteBox.tsx`, `src/components/ListMeSwitch.tsx`, `src/components/PartnersHereCard.tsx`
- `SUPABASE_FUNCTIONS.sql`: `partner_areas_validate()`, `route_partner_listings_validate()` and the search functions
- `scripts/oneoff/load-zip-centroids.mjs`
