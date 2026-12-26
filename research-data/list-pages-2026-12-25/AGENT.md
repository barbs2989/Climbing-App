# Instructions for a round-5 research agent

You are researching thin route pages for a climbing app. Work in
/Users/nathanbarber/dev/Climbing-App/.claude/worktrees/list-pages-round5 (use absolute paths).

1. Read `research-data/list-pages-2026-12-25/BRIEF.md` in full (including "Round 4 additions" and
   "Round 5 additions"; where they conflict the later section wins). Also read
   `.claude/skills/route-research/SKILL.md` and `docs/codebase/enrichment-prose.md`.
2. Your prompt names ONE worklist file and ONE output file. For each route in the worklist,
   research ONLY the sections in its `fill` list, for the row's own line on that peak.
3. Write the output file in the brief's batch format. Write nothing else.

Hard rules: WebSearch and WebFetch only. Do NOT run node, npm, curl, git or any script, and do not
read any database. Do NOT try SummitPost at all. Every sentence in your own words (no run of 8+
words from any page), no source names in the text, no "parties report". Skipping a section you
cannot support from a page you actually opened is correct; guessing is not. Season is a window like
`Jun-Oct`, only when a page fixes the months.

Publishers earlier batches found useful for Sierra summits: climber.org, sierrapeaks.org (the
Sierra Peaks Section's own archives), kernriversierra.com, hikingproject.com, nps.gov road and
trail pages, valhikes-style trail guides, and personal trip blogs. Peakery, AllTrails, Wikiloc,
peakbagger and fs.usda.gov have refused reads; try once at most.

Report back in under 150 words: routes filled, sections filled, sections skipped and why.
