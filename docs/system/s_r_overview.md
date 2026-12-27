# Route: Overview

Overview is the first tab on a climb. It says what the climb is, what it asks of you, how hard climbers found it, what it looks like, and what else is nearby.

## What it does

From top to bottom. A section with nothing on file shows an invitation to add it, or is left out.

1. **Your own state.** "On your objectives · Find partners →" if you saved the climb, and "✓ In your logbook" if you logged it.
2. **Fact tiles** (`TechStats`). Which tiles appear depends on the discipline: total ascent, high point, prominence, average grade, vertical relief, steepest slope, water, climb length, pitches, crux grade, approach gain, glacier, trip length, protection, start, landing, crash pads (left out above 20), rock and bolts. Below them sit rows such as location, other names, variations, anchor, descent, how it is when wet, fixed gear and rope.
3. **Is it in?** On ice and mixed climbs: what the latest report said about the ice and how long ago.
4. **What it takes.** On climbs that are not crag climbs: the experience, fitness and skills asked for, and the approach time. Signed in, your own skills are split into "On your profile:" and "Not on your profile yet:", with guides to each skill.
5. **Description**, and "About this peak" for its geology.
6. **Face**, or where on the peak the climb is.
7. **Access and hazard warnings** for the area, with who reported it (as "a climber"), the date and the end date.
8. **Recent hazards.** "Climbers reported N hazards recently", the first three, and a button to Reports.
9. **Range, county and first ascent.**
10. **Latest reports** in one line: how long ago, a freshness word, and the two most used tags.
11. **Difficulty breakdown.** Climbers rate each part of the climb from 1 to 5.
12. **Photos from climbers.** The first four, and a button to the Photos tab.
13. **Beta.** The crux, the moves, short tips, and beta from logged climbs. A button opens the section-by-section breakdown on the Plan tab.
14. **Topos.** Photos with the climb's line drawn on them.
15. **Link-ups.** Known link-ups with their order, how to join them, descent and logistics; then climbs climbers pair with this one.
16. **Route stats.** Views in the last 30 days, sends or summits, logged climbs, how many climbers have it on their objectives, the share who reached the top, typical car-to-car time, typical party size, grade votes and reasons for turning back. It also says who is viewing now, with up to four faces.
17. **More climbs here.** The first five, with "Show all N routes" (up to 100), and "Wrong place? Tell us where this climb belongs".
18. The Contribute card, top contributors, and the discussion.

On a crag climb the topo and beta come before the difficulty breakdown. On an alpine climb the topo sits near the top.

## Step by step

**Rating the difficulty**

1. Tap a number from 1 to 5 beside a part, for example "exposure" (1 is "sheltered", 5 is "very airy"). The parts differ by discipline.
2. It shows at once and `setDifficultyRating()` stores it in `route_difficulty_ratings`.
3. The average, to one decimal, comes back from `route_difficulty_votes`. The page says how many climbers rated.
4. Tapping the same number again removes your vote.

**Adding a topo**

1. Tap to add a photo. If the area already has topo photos, you are offered those to draw on first.
2. Draw the line. You can add variations, markers and a caption.
3. Tap "Post topo". The photo goes to the `topo-photos` store and a row to `topos`; the line goes to `topo_lines`.
4. If sending fails you are told that nothing you drew is lost and to try again.

**Suggesting a pairing**

1. Tap "+ Suggest a peak that links up with this" and pick a climb. A note is optional, up to 280 characters.
2. "Add pairing" writes a row of kind `pair` in `contributions`.
3. "Pairing added — it now shows on both climbs."

**Reporting the wrong place.** You say where the climb belongs. That goes to `contributions` as an `area_placement` claim for the Review desk.

## States and edge cases

- **No description:** "No route description yet", with "Write the description →". **No beta:** "No beta yet", with "Add beta →". **No topo:** "No topo yet".
- **No reports:** "No reports yet". **Reports did not load:** "Couldn’t load this route's reports".
- **Freshness words:** Fresh up to 14 days, Recent up to 60, then Stale. An ice report older than 45 days adds ", may have changed since".
- **Topos did not load:** the page says one may already be on file and that this is not a claim that there is none. Link-ups, pairings and the list of other climbs say the same kind of thing.
- **Stats did not load:** "Route stats aren’t reachable right now. Try again in a moment."
- **Warnings did not load:** "Couldn't check for access warnings".
- **Offline:** topos saved on the device still show, with a line saying so.
- **Guest:** can tap difficulty numbers but "only you see this — sign in to share it". Adding a topo photo asks for sign-in: "Sign in to add a topo photo." The skills comparison and the pairing button are for signed-in climbers.
- **Section size:** long sections fold when taller than 620 pixels and show the first 400.

## Rules

- One difficulty vote per climber for each part.
- Only the climber who drew a line can change or delete it. Only the climber who posted a topo photo can delete it, and not while others have drawn on it.
- A topo under review is seen only by its owner, who can use "Ask for another look".
- A pairing is refused if it is the same climb, if it is on the same peak ("That climb is on the same peak. A link-up joins two different peaks, so pick a climb on another one."), or if you already suggested it.
- A blocked climber's comments are hidden.
- Private reports count toward conditions but are never shown or named.

## Reads and writes

- **Tables read:** `routes`, `areas`, `climb_logs`, `profiles`, `contributions`, `topos`, `topo_lines`, `route_link_ups`, `route_pairs`, `route_difficulty_ratings`, `comments`.
- **Database functions read:** `route_stats`, `route_star_summary`, `route_difficulty_votes`, `route_logged_with`, `route_private_conditions`, `area_warnings_at`, `area_top_contributors`, `photo_likes_for`.
- **Writes:** `route_difficulty_ratings`, `topos`, `topo_lines`, `contributions` (pairings, wrong-place claims, edits), `photo_likes`, `content_reports`, `comments`, `comment_likes`, `comment_reactions`.
- **File store:** `topo-photos`.
- **Outside services:** none of its own. Skill guides are links to other sites.

## What else changes

- A difficulty vote changes the averages every visitor sees.
- A topo drawn on a shared photo also shows on the other climbs on that photo, under "Also on this photo".
- A pairing shows on both climbs.
- A wrong-place claim joins the Review desk's queue.
- Hazards shown here are the same ones voted on in Reports.

## Limits and known gaps

- Other climbers' reports are counted from the 60 newest. The list of report counts beside other climbs asks about at most 100 climbs.
- Short beta notes (under 220 characters) on climbs that are not crag climbs move into the tips list, so they are not beside the longer text.
- The approach, the pitch-by-pitch breakdown, the rack and the map are on the Plan tab, not here.

## Where the code is

- `src/components/RouteOverviewTab.tsx`: the order of the tab. `src/components/TechStats.tsx`: the tiles.
- `src/components/DiffRadar.tsx`: the difficulty breakdown, with `diffAxesFor()`.
- `src/components/IceFormationLine.tsx`, `src/components/PartnerRequirementsPanel.tsx`, `src/components/AreaWarningsBanner.tsx`, `src/components/PeakMetadataPanel.tsx`.
- `src/components/LinkUpsAndPairs.tsx`, `lib/LinkUps.jsx`, `src/components/PairsWellWith.tsx`.
- `src/components/ApproachPicker.tsx`: the choice of ways in, also used on Plan.
- `src/components/RoutePhotoLightbox.tsx`, `src/components/PhotoLike.tsx`: an opened photo.
- `src/components/TopoSection.tsx`: topos. `lib/RouteStats.jsx`: the stats and `ViewingNow()`.
- `src/components/TopContributors.tsx`, `src/components/Comments.tsx`.
- Data: `lib/db-contributions.js`, `lib/db-photos.js`, `lib/db-moderation.js`, `lib/db-logs.js`.
