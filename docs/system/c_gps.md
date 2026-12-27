# GPS track submission

This is the form a climber uses to send us a line for a map: a recorded GPS track of a climb, or the walk in to a crag. A person reviews every one. Nothing sent here shows on a map until it is approved.

## What it does

`GpsSubmissionModal` in `lib/GpsSubmissionModal.jsx` is one pop-up with two faces.

- **On a climb that is not a crag climb** its title is "Submit a GPS track". It wants the climbing route itself, not the approach.
- **On a crag** its title is "Add the trail to the crag". It wants the walk from parking to the base, not the climb.

Ways to give the line:

- **Draw on map** (crags only, and only when the map has parking, a crag point or a line already drawn to open on). Tap along the trail. It opens first when it is offered.
- **Paste:** GPX text (the common file format for tracks), or one "lat, lng" pair per line.
- **Upload file:** pick or drop a `.gpx` file.
- **How to export:** steps for Apple Watch, Garmin Connect, Strava, and Komoot or AllTrails. It takes no input.

The other fields:

- The date you climbed or walked it (recordings only).
- **I personally climbed this exact route**, or on a crag **I've walked this trail myself** (recordings only).
- **This is the climbing route, not the approach**, or on a crag **This is the walk in from parking, not the climb**.
- **Recorded with:** Apple Watch, Garmin, Strava, Komoot, AllTrails, Caltopo, Manual GPS Logger or Other. It starts on Garmin.
- Your name and notes, both optional.
- On a crag with no parking pin, **Add the parking spot** drops one. A ticked box offers it as the crag's parking pin.

## Step by step

1. The form opens from **Submit a track** or **Add the trail** on a climb's Plan tab, from **Draw the trail** or **Suggest a better trail** on an area's Getting there section, or from **Suggest this as the trail** in the website's drawing tool.
2. As you paste or load a file, `lib/gpxParser.js` reads the points and shows a quality score with any warnings.
3. **Submit track** (or **Submit trail**) runs the form's own checks, listed under Rules.
4. The points go to the background function `validate-gps`. If you are signed in, your session goes with them.
5. The function checks the track again, scores it and saves it in `gps_submissions` as "pending". It always saves as pending, however good the score.
6. If you are signed in, `notify-gps-climber` is called to email you a receipt.
7. If you dropped a parking spot and left the box ticked, it is sent as a separate suggestion for the area.
8. `notify-gps-admin` is called to tell the team.
9. The form says "Thanks for contributing", and "We've emailed you a receipt." only if the email really went.

**How the score is worked out** (0 to 100):

- Start at 50.
- Add 2 for each point past the fifth, up to 30.
- Add 10 if the line is between 2 and 20 miles long.
- Add 10 if it spreads more than 0.05° north to south or east to west.
- On the server only: take off 5 for each mile between the climb and the closest point of the track, up to 30, when that is over 2 miles.

The box is green from 70. At 90 it says "High quality: likely to be approved quickly".

## States and edge cases

- **Too few points:** a recording says "Track needs at least 10 points". While drawing, the button stays off and a line says how many you have.
- **A leg still being followed:** "Still following the trail for a leg."
- **Text it cannot read:** "Could not parse coordinates. Try pasting GPX XML or coordinate list (lat, lng per line)."
- **A dropped file that is not GPX:** "That file is not a .gpx track".
- **A GPX file** is read for track points first. Its waypoints are used only if it has no track points. Heights and times are not read.
- **While sending** the buttons are off and tapping outside does not close it.
- **Offline or a lost connection:** "Submission failed:" with the browser's reason. What you typed stays.
- **A guest** can submit. No email address is stored, so no receipt is sent and no later alert can reach them.
- **A blank name** is saved as "Anonymous".
- **The parking spot fails** but the trail went: the thank-you page says so and points to Suggest an edit.
- A traced line shows no quality score.

## Rules

Checked on the phone, in this order:

1. No drawn leg may still be loading.
2. There must be 10 drawn points, or something pasted.
3. A recording needs a date.
4. A recording needs the "I climbed it" or "I've walked it" box.
5. Every line needs the "this is the route" or "this is the walk in" box.
6. A recording must have at least 10 readable points.

Checked by `validate-gps`:

- A climb id of at most 200 characters, and 1 to 20,000 points, each a real latitude and longitude.
- From one connection: 10 submissions an hour, 30 a day, and 5 a week for one climb.
- From one email address: 10 a day.
- For one climb, from everybody: 25 a week.
- Name and device are cut to 80 characters, notes to 1,000, the date to 10.

Written down as warnings, but not refused:

- Fewer than 5 points.
- Fewer than 3 different points.
- A jump of over 10 miles between two points.
- A line under half a mile.
- On the server, any point more than 0.5° from the climb.

A traced line is saved as "Traced on the map", so a reviewer never mistakes it for a recording.

Your email address is never taken from the form. It comes only from your sign-in. In `gps_submissions` an admin can read every row, and you can read rows carrying your own sign-in address. No app user can write there directly.

## Reads and writes

- **Background functions:** `validate-gps`, `notify-gps-climber`, `notify-gps-admin`.
- **Sign-in:** the form reads your current session (Supabase sign-in accounts).
- **Table `contributions`:** the suggested parking pin, through `submitContribution()`.
- **Tables the functions use:** `gps_submissions` (the track), `routes` and `areas` (where the climb is), `gps_notifications` (emails sent), `edge_rate_events` (the limits; connection addresses are stored scrambled).
- **Outside:** the email sender, `api.resend.com`, called by the two notify functions. The drawing tab uses the Maps part for its pictures and footpaths.

## What else changes

- The track waits on the Review desk. Approving or rejecting runs the database function `review_gps_submission`, which refuses a line under 10 points.
- An approved climb track becomes the line on that climb's map, and its old height profile is cleared. An approved crag trail becomes the walk in for every climb at the crag. The line it replaced is kept on the submission.
- A signed-in sender is told in the app when it is approved or turned down.
- The submission is included in **Download my data**.

## Limits and known gaps

- There is no check that the date is not in the future.
- The score on the phone does not know where the climb is, so the server's can be lower.
- Looks wrong: `supabase/functions/notify-gps-admin/index.ts:109`. A track scoring under 70 sends the team no email, though it still waits for review. A crag trail traced with 10 to 14 points and under 2 miles always scores under 70, unless it spreads more than 0.05°.
- Looks wrong: `supabase/functions/notify-gps-climber/index.ts:100` promises a review "usually within 24-48 hours". The form deliberately promises no time.
- Looks wrong: `supabase/functions/notify-gps-climber/index.ts:101` tells a climber whose traced trail scored low to re-record it, though the form never showed them a score.
- A signed-in climber whose track scores under 70 can get two emails: the receipt, and "GPS track needs another pass" from `notify-gps-admin`.
- Not confirmed: whether email sending is switched on in the live project.

## Where the code is

- `lib/GpsSubmissionModal.jsx`: `GpsSubmissionModal`, with `handlePaste()`, `readGpxFile()`, `handleDrop()` and `handleSubmit()`.
- `lib/gpxParser.js`: `parseGpxXml()`, `parseCoordinateList()`, `detectGpxFormat()`, `validateGpxQuality()`, `calculateQualityScore()`.
- `lib/track.js`: `MIN_RECORDED_PTS`, the 10-point rule.
- `lib/TrailDrawMap.jsx`: the drawing tab.
- `supabase/functions/validate-gps/index.ts`, `supabase/functions/notify-gps-climber/index.ts`, `supabase/functions/notify-gps-admin/index.ts`.
