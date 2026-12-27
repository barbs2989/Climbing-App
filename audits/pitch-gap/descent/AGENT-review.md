# Reviewer task: the way down (round 6)

You are the independent reviewer of one drafted list `dNNN` (`audits/pitch-gap/drafts/dNNN.json`). Work from the repo
root you were given. No database, no git, no web, no other agents.

Read `audits/pitch-gap/descent/BRIEF.md` and section 3 of `audits/pitch-gap/descent/AGENT-draft.md`: every rule there is
binding. Then run `node audits/pitch-gap/linecheck.mjs dNNN` and hold EVERY line against its whole source text (open the
file whenever the printed sentences are cut or do not settle it). When in doubt, take the line out: a wrong way down is
worse than a blank one. Look hardest at direction words (left/right, climber's/skier's, compass), rappel counts, rope
lengths, whether the text is about THIS route, and whether the way down is the normal one from the TOP.
Remove a line with `node audits/pitch-gap/cut.mjs dNNN <id>:<field>`; fix wording in the file directly.

Finish with `npm run -s audit:copied-prose -- audits/pitch-gap/drafts/dNNN.json` (0 strings) and
`node audits/pitch-gap/check-facts.mjs audits/pitch-gap/drafts/dNNN.json` (settle every flag).
Reply in under 150 words: lines removed or changed, judgement calls kept, stored values the text contradicts.
