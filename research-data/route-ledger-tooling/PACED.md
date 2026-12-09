# IC5 restart — PACED (read this before BRIEF.md; it overrides BRIEF.md where they differ)

Mountain Project rate-limited the first IC5 run (HTTP 429) because 8 agents crawled the same pages in parallel
bursts. This restart runs 3 agents in total. Your fetching rules:

- STRICTLY SEQUENTIAL: one fetch at a time. Never Promise.all, never a loop that fires fetches together.
- WAIT AT LEAST 4 SECONDS between any two fetches (`await new Promise(r => setTimeout(r, 4000))`).
- Fetch each page ONCE; keep what you need from it.
- On a 429: wait 60 seconds and retry that one page; after 3 consecutive 429s, STOP, write what you have, and
  report. Never try to get around the limit any other way.
- Never use MP search. Reach pages by URL: the area page https://www.mountainproject.com/area/105716763/indian-creek
  lists the walls; a wall page lists its routes; route pages are /route/<id>/<slug>.
- Read the route's Description, Location, Protection AND Descent sections (MP pages have a separate Descent).

Everything else — what to record, shorthand values, no guessing, output shape — is in BRIEF.md.
