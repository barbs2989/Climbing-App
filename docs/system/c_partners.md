# Partners

This code finds climbing partners. It searches for climbers near a place, at an area, or wanting the same climb; it keeps the places where a climber lists themselves as looking for a partner; and it reads the profile facts a partner card needs. It also reads the crew invites and requests that wait on somebody.

## What it does

Everything is in `lib/db-partners.js`. A **listing** is a climber saying "I am looking for a partner here", at an area or for one climb.

**Searches**

- `usePartnersNear(origin, miles)`: climbers who live within a distance, nearest first. 50 at most.
- `usePartnersByObjective(routeIds, areaId, origin, miles)`: climbers who saved, or listed themselves for, one of these climbs, or any climb inside an area. Each row says which climbs matched (up to 20) and how many. 50 at most, and 500 climbs at most in one question.
- `usePartnersInArea(areaId, …)`: climbers listed at an area, inside it, or at a wider place around it.
- `usePartnersInAreas(areaIds, …)`: the same for several areas at once, merged into one list. A climber who matches more areas comes first.
- `usePartnersForMyAreas(…)`: climbers whose listings overlap mine.
- `useProfileSearch(text)`: climbers by @handle or shown name. 8 at most.

**Listings**

- `useMyPartnerAreas(userId)` and `useMyRouteListings(userId)`: mine, in the order I made them.
- `addPartnerArea()` and `addRouteListing()`: the one-tap *List me*. If I am already listed, nothing is changed.
- `savePartnerArea()` and `saveRouteListing()`: save a listing with its details: kinds of climbing (areas only), free-from and free-to days, and a note.
- `removePartnerArea()` and `removeRouteListing()`.
- `usePartnerAreaCounts(areaIds)` and `usePartnerAreaCount(areaId)`: how many climbers are listed, for up to 50 areas.
- `usePartnerAreasOfUsers(userIds)`: the listings of the climbers on screen.
- `UNLISTABLE_AREA_TYPES`: the kinds of place nobody can list at: the world, a country, a state or province.

**Facts about climbers on screen**, up to 200 people in one question

- `usePartnerRowsByIds(ids)`: the profile columns the match score needs.
- `usePartnerSkills(ids)`: the skills on their profile.
- `useMatchObjectivesOfUsers(ids)`: the objectives that count for matching.
- `useProfilesByIds(ids)` and `fetchProfilesByIds(ids)`: name, picture, handle and availability.
- `useFullProfile(userId)`: one whole profile. Mine comes in full; anyone else's holds only the columns I may read.

**Settings**

- `setDiscoverable(userId, on)`: whether partner search can find me.
- `setPhotosPublic(userId, on)`: whether others see my profile photos.

**Other reads kept here**

- `useMyCrewInvites(userId)`: crew invites waiting for my answer. Live.
- `useMyCrewRequests(userId)`: crews I asked to join and have not heard from.
- `useCrewHasMessages(crewIds)`: whether anyone has written in each crew's chat.
- `useMyContributions(userId)`: my own edits and additions, the newest 50 unless asked for more.
- `useAreaAccessPoint(areaId)`: the one trailhead every climb in an area agrees on, or nothing when they name different ones. It looks at 50 climbs at most.

## Step by step

**Searching near home.**
1. The screen passes a point and a distance. The point is rounded to about a kilometre so a phone's small movements do not search again.
2. The database measures to the centre of each climber's zip area, rounded to a tenth of a degree.
3. It answers with a distance rounded up to the next 5 miles. Nobody's zip or position is sent.
4. The distance is kept between 10 and 500 miles, whatever was asked.

**Listing myself at a crag.**
1. *List me* calls `addPartnerArea()`.
2. The database checks the area is not a state or country, that I hold fewer than 30 listings, and that a note has no blocked words.
3. The new listing comes back, and every list and count that shows partners is read again.

**Removing a listing.**
1. It leaves the screen at once.
2. If the server refuses, it comes back and the caller is told.

**Finding partners for a climb.**
1. Listed climbers come first, then those sharing the most climbs, then the nearest.
2. An objective counts only while it has not been climbed.
3. Crag climbs (trad, sport, top rope, aid, bouldering) not filed on a peak are left out: those partners are found by area.

**Turning on "find me in partner search".**
1. `setDiscoverable()` writes the switch and asks for the stored row back.
2. If no row comes back, it is an error, so the switch never shows a change that did not happen.

## States and edge cases

- **Failed reads** are errors on every function here. For several areas at once, one failed area makes the whole search an error, not a shorter list.
- **Nobody listed** is an empty list. A climber who has no listings is present with an empty list; one who was not read is missing. The counts work the same way: an area with nobody is 0.
- **Signed out.** The searches refuse with "sign in to search for partners". Profile search works signed out, with fewer columns.
- **No distance given.** Everybody matches and the distance is blank. With a distance, climbers with no zip drop out.
- **Dates on a listing** disappear from what others see the day after they end. The listing stays.
- **An empty name search**, or only "@" or punctuation, asks nothing and answers an empty list. Over 80 letters also finds nobody.
- **Typing** waits 250 thousandths of a second. The last results stay while the next ones load.
- **Freshness.** 60 seconds for most, 15 minutes for the access point.
- **Offline.** Only `useProfilesByIds` has a fallback: the names saved with a downloaded climb's trip reports.
- **A growing list** keeps the skills it already has while more people load.

## Rules

- **Who appears.** Only climbers with *find me in partner search* on, whose account is active, and who have not blocked the person searching. A search never shows you yourself.
- **Listing limits.** 30 areas ("at most 30 listed areas") and 30 climbs ("at most 30 listed climbs"). A note is cut at 140 letters by the app, and the database holds the same limit. Free-from and free-to come as a pair, in order.
- **Refusals a climber can see**
  - A state or country: "a whole state, province or country is too broad — list yourself at a region, range, canyon, crag or peak inside it"
  - A crag climb: "list yourself at the crag — partners for a crag climb are found by area"
  - A note with a blocked word: "that note can't be posted — please reword it"
- **State listings do not spread.** Someone listed across a whole state, from before the rule, does not show at every crag inside it.
- **Listings are private rows.** Only the owner reads or changes them directly. Others see them only through the searches.
- **Suspended accounts** cannot add or change a listing, but can remove one.
- **Names.** A real name is shown only when its owner chose to show it. Location, availability, gender, pronouns, skills and pace are not given to signed-out visitors.

## Reads and writes

- `partner_areas`: my area listings, read and written.
- `route_partner_listings`: my climb listings, read and written.
- `profiles`: read for cards, search and the full profile; written for the two switches.
- `areas` and `routes`: names, grades and the access point (`routes.road`).
- `crew_members` and `crews`: my invites and requests.
- `crews_messages`: one row per crew, to know if anyone has written.
- `contributions`: my own contributions, with the climb or area name.
- Through the database's own functions: `objectives`, `profile_zips` and `zip_centroids` (distance), `blocked_users`, and account standing.
- Database functions: `partners_near`, `partners_by_objective`, `partners_in_area`, `partners_for_my_areas`, `partner_area_counts`, `partner_areas_of_users`, `match_objectives_of_users`, `profile_search_ids`, `my_profile`.
- Live updates: `useMyCrewInvites` listens to `crew_members`.
- No background function and no outside service is called from here.

## What else changes

- A new or removed area listing refreshes: my listings, both area searches, the counts, and the listings on other cards.
- A new or removed climb listing refreshes my climb listings and the search by climb.
- Changing a profile switch refreshes every screen that shows profiles. The list of them, `profilesReaders`, is kept in this file and used by the profile code too.
- Turning *find me in partner search* off removes the climber from every search above and from others' counts.

## Limits and known gaps

- Every partner search stops at 50 climbers and does not say there were more.
- Looks wrong: `partner_area_counts` does not leave out suspended or banned climbers, while the lists it counts for do. A crag can say "1 climber listed" and show nobody (`SUPABASE_FUNCTIONS.sql` line 6836). `partner_areas_of_users` and `match_objectives_of_users` have the same gap, but only for people already on screen.
- The count also leaves out climbers I blocked. The search functions do not: hiding them is left to the screen.
- `useCrewHasMessages` asks one question per crew, so a climber in many crews sends many.
- `usePartnerRowsByIds` returns only climbers who can be found in partner search; the rest are missing from its answer.
- `useProfilesByIds` sends every id in one question, with no limit of its own.
- Not confirmed: whether every screen that lists these results hides the climbers I blocked.

## Where the code is

- `lib/db-partners.js`: every function above.
- `lib/profileCols.js`: `PARTNER_COLS`, `FULL_PROFILE_COLS` and `profileCols()`, which decide the profile columns another climber may read.
- `lib/live.js`: `useLiveQuery()`.
- `lib/db-shared.js`: `useDebouncedTerm()`, the typing delay.
- `lib/queryClientRef.js`: `patchQueries()` and `invalidateKeys()`.
- `lib/PartnerSearch.jsx`, `lib/MyPartnerAreas.jsx` and `src/components/RoutePartnersTab.tsx`: main screens that use it.
