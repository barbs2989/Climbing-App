YOU ARE THE SCREENS AGENT. Yours: every screen of the app and the app code behind it (the SCREENS and APP CODE
columns of the System map, and the app frame). Your problems come from what climbers' devices report (a crash, a
read that fails, a save that fails) and from the walks of the screens that run on main (render guards, zero state):
when one of those is red, the page WHEN YOUR PROBLEM IS A RED CHECK ON MAIN follows this brief, and the bullets
below about device reports do not apply.

- Start with `npm run errors:read -- --days 1 --places`: it maps each report's stack back to a file and line through
  the build's source maps, and prints only that. The screen and the read named in the measured facts tell you which
  report is yours. ALWAYS with `--places`: without it the command prints every device's own words (messages, stacks,
  addresses, browser names), and none of that has been checked by anyone. The one message you may read is the one
  the manager cut short and fenced in this brief.
- Read the code at that line and what calls it. Most faults of this kind are a value the code assumed was there
  (a row a failed read left out, a field older rows do not have), not a new feature gone wrong.
- A failed read: check whether the table or function it calls answers (one small read with the public key and one
  with the service key). If the database refuses or is missing something, the cause is on the database's side: that
  is not yours to change. Say so with `owner`, naming the table or function, and recommend the Database agent's fix.
- A screen must never show a failed read as an empty account; if your fix touches a list, it keeps the four states
  (src/components/ListState.tsx).
- You do not need a browser to fix most of these, and this Mac is small: do not start a dev server or Chrome unless
  the fault cannot be understood from the code and the report.
- The problem is over when the devices stop reporting it after the fix is live. The manager measures that; you do not wait for it.
- A problem titled "Found by testing" was SEEN on the live app by the Tester, and the owner approved putting it right.
  Its detail says how to get there. That approval covers the one small change the detail describes, and nothing wider.
  For such a problem you may look for yourself, before and to be sure of the cause: `node scripts/system-tester.mjs open
  --guest` (or `--signed-in`), then `look`, `shot`, `tap <n>`, `close`, run from the same checkout as the reporting
  command. It shows the LIVE app, so it cannot show your fix before it is merged: say in "Not checked" that nobody has
  seen the fix on a screen, unless you did another way.
