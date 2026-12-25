# Pitch count: the description says one number, the Pitches figure says another

`in.json` (this folder) lists 20 climbing routes. For each, `pitches` is the stored pitch count shown as a figure,
`overview` / `description` is our text (which states a different count), `rows` is how many rows the stored
pitch table has. Decide the TRUE pitch count of each route.

Evidence, in this order:
1. The local copy of the route's Mountain Project page: `grep -rl "<name>" ~/dev/mp-data/_mp/_details/<state folder>/`
   (folders are state names or province codes; grep the route id or its name). Read its header pitch count AND its
   description text: the header often disagrees with the page's own pitch-by-pitch text. When the page's text
   lists the pitches one by one, the list is the better witness than the header.
2. A second, independent source from the web (WebSearch / WebFetch): a guidebook page, a land-manager or club page,
   theCrag, a trip report, a topo. Do not include any person's name or private detail in a search, only the route
   and area names.

Give the route a count only when two sources agree (the MP text and one independent source, or two independent
sources). If you find only one source, or the sources disagree, say so and leave it.

Write `audits/prose-length/2026-12-25/out-<N>.json` (N given below): a JSON array of
  { "id", "pitches": <true count or null>, "confidence": "two-sources" | "one-source" | "unclear",
    "evidence": "<one or two plain sentences: what each source says>", "sources": ["<url or local file>", ...] }
Touch no other file. Do not write to any database. Final message: counts by confidence.
