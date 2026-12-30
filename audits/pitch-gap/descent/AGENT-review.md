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

Cut these yourself, do not report them as judgement calls (they were cut every time at the last read, d600-d614):
- any rappel, in either field, with no rope length the text ties to it and no stated drop of 30 m / 98 ft or less;
- "one rope works" where the text adds stretch, "just", "barely", "watch the ends" or a 100 ft rappel on a 60 m rope;
- the two-rope sentence when two ropes appear only in the gear list, or only a side trip or one option needs them;
- a way down you had to infer, one for a different finish than the stored route, or one that stops part-way;
- a fixed rope or handline on the way that the note leaves out (say it is there; never say to trust it).
Report as judgement calls only what these rules do not settle.
Also cut: a rappel off a single nut, old slings, one tree of doubtful health or any anchor the text itself worries about;
and a way down that is only "it is possible to" plus the name of a gully.
Also cut any rope claim, one rope or two, that the text hedges ("pretty sure", "I think", "should").

More to cut yourself (added after d657):

- A stated rope that is too short for a stated drop: half the rope must cover the drop (a 50 m rope covers 25 m, about 82 ft). Cut the line and report the route.
- A 50 m rope with no pitch or rappel length to check it against.
- "None." when the way down has any 5th class move. The descent note may stay if it states the grade.
- A two-rope sentence that rests only on the gear or Protection list, with nothing there about rappelling.
- A line that disagrees with a rappel line already stored on the same route. Cut ours and report it.
- On a route of 6 pitches or more, a way down that only names a side, a feature to go round, or "walk off" with no landmark or direction to follow. On long routes it has to be enough to act on.
- A one-party improvised anchor ("we slung a boulder"), or a rope claim taken from an old descent the text says has been replaced.
- Rappels that use the whole half-rope (35 m on a 70 m rope) or whose stated total is longer than the rappels can cover.
