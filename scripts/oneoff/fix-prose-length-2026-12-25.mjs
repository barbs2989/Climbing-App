#!/usr/bin/env node
// audit:prose-length, third pass (2026-12-25): of 32 flags, 20 were real disagreements between a description's
// pitch count and the Pitches figure. Two were settled by two independent sources, and in both the figure is right
// and the sentence was wrong. The other 18 have one source or sources that disagree: audits/prose-length/2026-12-25/.
// Dry run by default; --apply writes.
import { runDataJob } from "../lib/data-job.mjs";
await runDataJob({ job: "fix-prose-length-2026-12-25", plan: [
  { id: "co_allosaur", expect: { area_id: "co_west_ridge_part_a_verschneidung_to_base", pitches: 3, overview: "Two pitches start at a juniper on the south-facing Amphitheater wall, traversing left past a fixed pin and continuing up the face." },
    set: { overview: "Three pitches start at a juniper on the south-facing Amphitheater wall, traversing left past a fixed pin and continuing up the face." } },
  { id: "nm_torreon_estrellada_a_k_a_mountain_momma", expect: { area_id: "nm_torreon", pitches: 6, overview: "Mountain Momma is a seven-pitch 5.10c trad route on Torreon. The fourth pitch tackles a bulge above a fixed pin and continues into a crack." },
    set: { overview: "Mountain Momma is a six-pitch 5.10c trad route on Torreon. The fourth pitch tackles a bulge above a fixed pin and continues into a crack." } },
] });
