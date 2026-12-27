# Photos and topos

A topo is a photo of a wall or mountain with climbs drawn on it. These three database tables hold the record of each topo or area photo, the lines drawn on topos, and the likes on photos. The picture files themselves are in storage (a file store), not in these tables.

## What it does

**`topos`: one row per topo photo or area photo.**

| Column | Meaning |
|---|---|
| `id` | the row's id |
| `area_id` | the place it was posted from. Required |
| `route_id` | the climb it was posted on. Empty for an area photo |
| `area_photo` | true for a photo added from an area page. Such a row must have no climb. Default false |
| `storage_path` | where the file is in the `topo-photos` bucket |
| `alt` | a description for screen readers, up to 300 characters. Blank is stored as empty |
| `caption` | the poster's note that everyone reads. No length limit |
| `photographer` | free text credit |
| `license` | default `contributor-affirmed` |
| `created_by`, `created_at` | who posted it (filled from the sign-in) and when |
| `moderation` | `visible` (default), `held` or `removed` |

**`topo_lines`: one climb drawn on one topo.**

| Column | Meaning |
|---|---|
| `topo_id`, `route_id` | which photo and which climb. Both required |
| `points` | the line, as a list of x and y positions |
| `pins` | markers on the line, each may have a note |
| `label` | the line's name |
| `variants`, `variant_labels` | other versions of the climb, drawn as separate lines, and their captions |
| `created_by`, `created_at`, `moderation` | as above |

A photo posted on one climb can carry lines for other climbs at the same place. The route page draws this climb's newest line, its older lines as alternates, and the other climbs faintly.

**`photo_likes`: one like by one climber on one photo.** The key is climb, photo address and climber, so you can like a photo once. `photo_url` must start with `https://` and be at most 1,000 characters. A trip report's photo has no row of its own, so the address names it.

## Step by step

**Adding a topo photo**
1. The climber signs in and picks a photo on a route page.
2. The app removes the location saved inside the picture and scales it to at most 2,048 pixels on the long side.
3. It uploads the file to `topo-photos` under the climber's own folder.
4. It adds the `topos` row. If the database refuses the row, the file is taken back down.
5. The climber draws, and the line is saved in `topo_lines`.

**Adding an area photo** is the same, from an area page, with `area_photo` set and no climb. The database accepts it only where `area_takes_photos()` says yes: a peak, or a small specific place (its sub-places within 2 km). States, ranges, countries and general areas are refused.

**Editing.** The poster can change the description or caption. The drawer can change a line. A change the database refuses is undone on screen.

**Deleting**
1. Deleting a line removes its row only.
2. Deleting a photo removes the row first, then the file. All lines on it, for every climb, go with it.

**Liking a photo**
1. A tap adds or removes a `photo_likes` row. The word changes at once and is put back if the write fails.
2. Counts come from the function `photo_likes_for()`, which returns how many likes each photo has and whether you are one. It never says who. It reads up to 300 photos at a time.

**Showing an area's photos.** `area_photos()` gathers topos, area photos and route photos (which live in `contributions`) at that place and below it, newest first, 40 on the page (never more than 100).

## States and edge cases

- A guest sees visible topos and lines and like counts, but cannot add or like.
- A `held` or `removed` topo or line is shown only to the person who posted it and to admins.
- "Add a topo photo" first offers the visible photos already at that wall or peak (up to 60), so people do not post a second copy.
- With no signal, a route page can show topos saved to the device for that route.
- A topo made while offline can be kept on the device and sent later with the same id. A second send is refused as a duplicate, which tells the app the first one arrived.
- An area that takes no photos returns no strip.

## Rules

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| `topos` | anyone, unless hidden (then poster and admin) | signed in, as yourself, with a climb, or as an area photo at a place that takes them | the poster | the poster |
| `topo_lines` | same as above | signed in, as yourself | the drawer | the drawer |
| `photo_likes` | your own rows only | your own | no policy | your own |

- A suspended or banned account cannot add or change topos and lines, or add likes.
- `moderation` can only be changed through ClimbMatch Safety ("content is taken down or restored only through ClimbMatch Safety"). Whatever a client sends on a new row is replaced with `visible`.
- A line must be for a climb at the place the photo was posted from: "A line on this photo has to be for a climb at the same place the photo was posted from."
- A photo with other climbs drawn on it cannot be moved: "Climbs at the place this photo was posted from are drawn on it, so it cannot move to another place."
- A refused delete says "only the climber who posted it can" (photo) or "only the climber who drew it can" (line).
- New or edited words (`alt`, `photographer`, `caption`, line names, captions and marker notes) are screened against the blocked-word list. A match hides the item and files a report.

## Reads and writes

- `topos`: read by route pages, area pages, trip logging, offline saving and data export; written by the add, edit and delete functions.
- `topo_lines`: read with their topo; written from the line editor.
- `photo_likes`: written by the like button; read through `photo_likes_for()`, plus your own rows for export.
- The `topo-photos` bucket holds the files.
- `contributions` holds ordinary route photos (rows of kind `photo`), which the area strip mixes in.

## What else changes

- Contribution points: a visible topo counts 5 for its place and a line counts 2. So posting or removing one moves leaderboards and the area's top contributors.
- A content report on a `topo` or `topo_line` can hide it (three reporters hide it automatically).
- Deleting an account deletes its topos, lines and likes, and its files. Lines other people drew on a deleted photo go too.
- Deleting an area deletes its topos. Deleting a climb deletes its lines and likes, and leaves a topo with an empty climb. A climb's id change follows into `topos`.

## Limits and known gaps

- A like is tied to a photo's address, so a replaced photo starts at zero.
- There is no screen for a list of who liked a photo, by design of the read function.
- Not confirmed: whether any screen sets `photographer` or changes `license`.

## Where the code is

- `lib/db-photos.js`: `useRouteTopos()`, `useAreaTopos()`, `useAreaPhotoFeed` (reads `area_photos`), `uploadTopoPhoto()`, `uploadAreaPhoto()`, `updateTopoAlt()`, `updateTopoCaption()`, `usePhotoLikes()`, `setPhotoLike()`
- `lib/db-moderation.js`: `submitTopoLine()`, `updateTopoLine()`, `deleteTopoLine()`, `deleteTopoPhoto()`
- `lib/photoUpload.js`, `lib/photoPrivacy.js`, `lib/unsentTopos.js`
- `src/components/TopoSection.tsx`, `src/components/TopoPhotoModal.tsx`
- `SUPABASE_SCHEMA.sql`, `SUPABASE_FUNCTIONS.sql`
