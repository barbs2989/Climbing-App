# Route: Find

The Find tab is where you look for people to climb this route with. It lists crews that have spots, climbers who want the climb, and a way to start your own crew. A crew is a small group planning one trip together.

## What it does

**Signed in, from top to bottom**

1. **Your crews here.** Your own crews on this climb, with the date or "No day picked yet".
2. **The heading.** "Find a partner for this route", or "Climbers at …" on a crag.
3. **What the climb asks for.** On a crag climb the experience and skills are shown here. Elsewhere a link leads to them on Overview.
4. **Your listing.** "Looking for a partner for this route?" with "List me for this route". Once listed you can add dates and a note, or remove yourself.
5. **The search.** This is the same search as Crews › Find, fixed to this place:
   - Open crews, and Climbers, as two views;
   - filters for discipline, dates, distance and lead grade, sorting, and more under Filters (experience, skills, pace, gender);
   - "Start a crew", already set to this climb or crag.
6. **See more in Crews** opens the full search for the same place.
7. **Also climbing at …** (not on crag climbs). Climbers listed at the area, six at first, with "See everyone…".

**A crew's card** shows the place, the date, how many are in, invited and still wanted, who is in it, the note, and how its grade compares with yours. The button is "Request to join crew".

**On a crag**, partners are found for the crag as a whole, because people pick a crag first and climbs later. On a peak, the search is for climbers who saved this climb.

**A guest** sees "Current crews" (three at first) and "Explore all partners in the finder ›".

## Step by step

**Listing yourself**

1. Tap "List me for this route". It shows at once.
2. `addRouteListing()` adds a row to `route_partner_listings`.
3. To add dates or a note, edit the listing and save. `saveRouteListing()` updates the same row.
4. Removing yourself deletes the row.

**Asking to join a crew**

1. Tap "Request to join crew".
2. A row with the status `pending` is added to `crew_members`. The message is "Asked to join — tap Requested again to take it back."
3. The button now reads "✓ Requested · tap to withdraw". Tapping it takes the request back.
4. The crew decides in their Requests list.

**Starting a crew**

1. Tap "Start a crew on …".
2. The Start a crew sheet opens with the climb or area filled in.

**Finding climbers**

1. For a peak climb, `partners_by_objective` returns up to 50 climbers who have it on their objectives or are listed for it.
2. For a crag, `partners_in_area` returns up to 50 climbers listed there.
3. The app then reads what each card needs: skills, grades, areas, when they are free, reliability, and whether their email is verified.

## States and edge cases

- **Loading:** "Loading crews and climbers…"
- **Crews did not load:** "Couldn’t load open crews, so this is not every crew out there. Check your connection and try again." A guest sees "Couldn’t load the crews forming here — check your connection and try again."
- **No crews:** "No open crews here yet." For a guest, "No crews are forming here yet."
- **More than 10 crews:** the first 10, then "Show all N crews".
- **No climbers:** a card headed "Ways to find a partner", with buttons to search wider.
- **Your listing did not load:** "Couldn’t load whether you’re listed for this route — check your connection and try again." While it checks: "Checking your listing…"
- **Your listing's dates have passed:** the box says they ended.
- **You are hidden from partner search:** "You’re hidden from partner search, so this listing isn’t shown to anyone. Turn it on in Privacy".
- **Guest:** "Sign in to see who climbs here, and to list yourself." and "Sign in to start a crew."

## Rules

- A listing needs both days or neither: "Pick both days, or clear them to stay listed any time". The last day cannot be before the first: "The last day is before the first".
- A note is at most 140 characters.
- One listing per climber for each climb.
- Asking to join needs an account: "Sign in to ask to join a crew."
- Climbers you blocked are not shown, and you are not shown to yourself.
- Distance is always rounded. Nobody sees another climber's zip code.
- A session at an area can be started only at a named crag, not at a peak, a state or a country.

## Reads and writes

- `route_partner_listings`: your listing, read and written.
- `crew_listings` (a database view over crews that have open spots): open crews, the newest 200, read.
- `crews` and `crew_members`: your crews, read; a request to join, written.
- `profiles`: names, pictures, skills, grades, gender and when free, read.
- `routes` and `areas`: what each crew is on, read.
- **Database functions:** `partners_by_objective`, `partners_in_area`, `partners_near`, `partner_areas_of_users`, `match_objectives_of_users`, `partner_signals`, `partner_counts`, `reliability_of_users`, `verified_user_ids`, and `route_stats` for how many have the climb on their objectives.
- No file store, background function or outside service is used by the tab itself.

## What else changes

- A listing makes you appear when others open this climb, and in Crews › Find.
- A request shows in the crew's Requests.
- A crew you start appears in your Crews tab and, while it has spots, to others here.

## Limits and known gaps

- Only the newest 200 open crews are read, so an older one can be missing.
- Reliability, skills and similar details are read for the first 200 climbers on the page.
- Searching climbers by name is not offered here; it is in Crews › Find.
- This tab does not send a message by itself. You open a climber's profile first.

## Where the code is

- `src/components/RoutePartnersTab.tsx`: the tab.
- `src/components/PlaceFind.tsx`: puts the Crews search on this page.
- `src/components/ListMeOnRouteBox.tsx`: your listing.
- `lib/PartnerSearch.jsx`: the search. `lib/CrewFinder.jsx`: the open crews.
- `lib/db-partners.js`: `usePartnersByObjective()`, `usePartnersInArea()`, `addRouteListing()`, `saveRouteListing()`, `removeRouteListing()`.
- `lib/db-crews.js`: `useCrewListings()`, `addCrewMember()`.
- `ClimbMatch.jsx`: `reqJoin()`.
