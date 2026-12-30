# Ranks

Ranks is the Leaderboards tab. It counts the climbs people have logged and puts climbers in order, for everyone, near you, among your friends or in one area. Tapping a number shows the climbs behind it.

## What it does

**Who is ranked.** Four buttons: *Overall*, *Near me*, *Friends*, *By area*.

- *Near me* has a distance slider, 10 to 250 miles in steps of 10; the last stop means 500 miles. It starts at 120.
- *By area* shows "Ranking in" with the place and a "Change" button. That opens a picker (`RankAreaPicker`): search any crag, peak or area, or go down from country to state to area, then "See rankings for …". It starts on the USA. At a single crag or wall it may also show the *Crag regular*, the climber with the most days logged there in the last 90 (at least two).

**What is ranked.** Two menus:

- *Climbing type*: All, Sport, Trad, Top rope, Bouldering, Alpine, Mountaineering, Scrambling, Ice, Mixed, Aid.
- *Ranking*: the board. Which boards are offered depends on the climbing type.

**The boards**

| Board | What it counts |
|---|---|
| Send points | A score for each different climb sent, from its grade |
| Onsight pts | A score for climbs done first try (sport, trad and bouldering) |
| Sends 1yr | Different climbs sent in the last 365 days |
| Peaks 1yr, Peaks all-time | Different summits |
| Vert 1yr | Height of the climbs finished in the last 365 days |
| Days 1yr | Different days with a logged climb |
| Top climbs | A list of climbs, not people: up to 40, by how many climbers shared a public report |
| Classic climbs | Different classic climbs sent |
| Days, Sends and Vert this month | The same counts since the 1st of the month |
| Contributions | Points for what someone added to the catalog |

**The list.** The top three are drawn as a small mountain ridge, with your own place on it when you are lower. Below is the list: 15 rows, then "Show more" 15 at a time, up to 100. Each row has place, picture, name, ✓ for a confirmed email, home or distance, and a match % when it can be worked out. Your own row is marked YOU and shown at the end if you are further down. Tapping a person opens their profile.

**Why this number.** Tapping a number opens "How … got …" (`lib/RankBreakdown.jsx`): the rule for that board, each climb with its date and points, and the total. Climbs kept private are added up in one line, never named to others. For Send points, climbs that scored nothing are listed under "Not counted here".

**Top contributors** (`TopContributors`) is a small board on area pages, not on this tab: the top three, then up to ten. The "★ Top Contributor" tag needs at least 10 points and more than one person on the board.

## Step by step

1. You open Ranks. If your account has a zip code it starts on *Near me*, otherwise on *Overall*.
2. The app asks the database function `leaderboard` for that scope. It returns every board's numbers at once, so changing the board or climbing type is instant.
3. The database leaves out hidden, banned, suspended and blocked climbers, then counts.
4. Changing the scope, distance or area asks again. So does a change to your own logs.
5. Ties share a place. Someone with zero is not listed.

**How a climb becomes Send points**

1. It must be a send, not an attempt, a fall or a turn-back.
2. It must be backed: a partner you tagged confirmed it, or you recorded it with GPS.
3. Its grade becomes a number. 5.10a is 10 and each letter adds a quarter; V, WI and M grades are changed to the same scale.
4. The score is 8 plus the grade squared times 0.35. A 5.10a is worth 43 points.
5. Top rope and following score one letter lower.
6. Each climb counts once, from its best log.

**Onsight points** are 10 plus the grade squared times 0.3, only when an onsight or flash was your first log on that climb, and only when backed.

## States and edge cases

- **Loading:** "Loading rankings…".
- **Failed:** "Couldn't load the rankings, so this board is unread rather than empty. Try again in a moment." If older numbers are on screen: "Couldn't refresh the rankings; showing earlier results."
- **Your own climbs failed to load:** a note says your standing is understated.
- **Friends failed to load:** the Friends board says it is unread rather than empty.
- **Empty:** "Nobody has scored on this board yet.", "No climbing friends yet. …", "No climbers logged near you yet. Try widening the distance.", "No climbs in this scope yet."
- **You are not on the board:** a line says why. For Send points: "Have a partner confirm a climb, or record it with GPS, to place here."
- **No zip code:** Near me shows only you and asks you to add one.
- **You turned rankings off:** "You're hidden from leaderboards — you won't appear in any ranking."
- **Guest:** the database gives rankings only to signed-in climbers, so no board is read. In place of the four buttons, the menus and the list, the tab says "Sign in to see the rankings" with a Sign in button.
- **The number changed:** opening the detail counts again. If it differs from the row, the board is refreshed.
- **Climbs waiting for you to confirm:** a line at the top opens Requests.

## Rules

- A partner's confirmation counts only if they are tagged in the log, are your friend, have a confirmed email, and neither of you blocked the other. The same partner backs at most 12 climbs a year.
- A denied tag removes the climb from every board.
- A GPS recording counts only if it has at least 20 points, starts within a day of the logged date, lasts 20 minutes to 4 days, never goes faster than 60 km an hour, and passes within 5 km of the climb.
- One log counts per climb per day, and at most 30 logs a day.
- A climb without a date, or one dated in the future, does not count.
- Reports of conditions only are not climbs.
- The month starts on the 1st, Los Angeles time.
- Distances to other climbers are rounded up to the next 5 miles.
- Private climbs count in the totals. Only their names are hidden.

**Contribution points:** an approved new climb 10; a photo or a topo 5; an approved fact or new area 2; a line on a topo 2; a trip report shared with everyone 2, once a month per climb; a base check-in that others confirmed 2; anything else, such as a sun vote or a pairing, 1. Each kind counts once per climb.

## Reads and writes

Ranks only reads. It saves nothing.

- `leaderboard`: people and their numbers. `leaderboard_top_climbs`: the Top climbs list. `rank_breakdown`: the climbs behind a number. `crag_regular`: the regular at a crag. `area_top_contributors`: the board on area pages. All are database functions.
- Behind them: `climb_logs`, `climb_log_confirmations`, `verification_records`, `connections`, `blocked_users`, `profiles`, `vouches`, `routes`, `areas`, `profile_zips`, `zip_centroids`.
- For contribution points: `contributions`, `topos`, `topo_lines`, `route_base_checkins`, `climb_logs`.
- For the match %: `partner_areas`, `objectives` and the reliability record.
- No background function and no outside service.

## What else changes

- Logging, editing or deleting a climb changes the boards the next time they load.
- A partner confirming or denying your climb changes Send points, Onsight points and, for a denial, every board.
- The switch in Settings › Privacy & safety takes you off every board, including Top contributors.

## Limits and known gaps

- Only the top 100 of each board are shown.
- The board does not update by itself while it is open.
- A photo alone does not back a climb for points.
- Looks wrong: `lib/Leaderboards.jsx:160`, the note under Contributions, says a logged climb earns 1 point, but the database function `contribution_points` gives nothing for one. The note also leaves out the 2 points for a confirmed base check-in.

## Where the code is

- `lib/Leaderboards.jsx`: the tab, the boards and the notes.
- `lib/RankBreakdown.jsx`: the climbs behind a number.
- `lib/rankGrade.js`: `rankGrade()` and `styleGrade()`, the grade scale. `rank_grade` in the database is the same scale.
- `src/components/RankAreaPicker.tsx`, `src/components/RankRidge.tsx`, `src/components/TopContributors.tsx`.
- `lib/db-contributions.js`: `useLeaderboard()`, `useRankBreakdown()`, `useTopClimbs()`, `useCragRegular()`, `useAreaTopContributors()`.
- `SUPABASE_FUNCTIONS.sql`: `rankable_logs`, `log_track_backs_climb` and `contribution_points`, the counting rules.
