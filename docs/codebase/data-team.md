# The data team

A team of agents that researches and fills route and area data, and re-checks what is already live
(owner, 2026-12-26). Each role has one job and only the tools that job needs. Every step that can be a script is
a script. The team reports to the Review desk's **Data team** section (`review.html#datateam`).

Read this before you run a batch, change a role, or change what the team is allowed to write.

## What the team does, and what it never does

- **It fills blanks and locks what it confirms.** A FACT already on a page is never changed by the team; the
  live editor may reword a badly written text, with the same facts in it (*Re-checking live data*). When
  publishers disagree with the page, or with each other, the item is listed for the owner (*Needs you*).
- **Every field** of a climb and its area, for **every discipline**, in **every state and province**
  (`scripts/data-team/fields.mjs`: 72 fields). Three kinds are handled differently:
  - a *classification* (the grades, aspect) is researched and reported with its evidence, never written by the team;
  - a *position* (waypoints, the trailhead pin) is not web research at all: it stays with the open-data pass
    (`.claude/skills/route-waypoints-and-tracks/`) and is **not wired into the team yet**;
  - an *area* fact (walk-in, parking, season, rock) is stored once on the area and shown on every climb there.
    Area facts have no evidence ledger, so they are filled but cannot be locked.
- **It never merges or deletes** a climb or an area, and never solves a login, paywall or CAPTCHA.

## The roles

| Role (`.claude/agents/`) | Job | Tools it holds |
|---|---|---|
| `data-manager` | Runs the batches. Starts the others. Never researches or writes | everything except the web |
| `data-researcher` | Finds published facts for blank fields, each with the page and the exact words | web search and fetch only |
| `data-auditor-facts` | Re-checks live values **without being told what the page says** | web search and fetch only |
| `data-reviewer` | Reads the facts a script could not settle against their pages | web search and fetch only |
| `data-writer` | Turns confirmed facts into our own wording. Never sees a source page | none it can read with |
| `data-editor` | Reads every new text: is the wording ours, is it factual, does it read well? A gate, it never rewrites | none it can read with |
| `data-live-editor` | Reads text **already on a page**, whoever wrote it, beside the climb's own figures | none it can read with |
| `data-publisher` | The only role that makes a batch go live, through the guarded writers | commands and files, no web |
| `data-auditor-rules` | Runs the next read-only audit of live data in rotation | commands and files, no web |

**The rule behind the table: no role that reads the open web can run a command or touch a file, and no role that
can write has seen the web.** A web page that tries to instruct an agent reaches a role with nothing to act with.
`check:data-team` fails if a role file breaks this.

A session reads role files from the folder it **started in** (Claude Code watches that folder's `.claude/agents/`
and picks up a change within seconds). The session that built the team started somewhere else and entered its
worktree afterwards, so it never saw them ("Agent type not found"). For that case only,
`brief --inline-roles` carries the role instructions, model and effort inside the prompt, and the tool limits are
then **not** in force. Routine batches never use it: start the manager from the repo folder.

## One batch, step by step

```
plan → research → evidence → review → write → copy check → publish → record
       agents     script     agent    agent   script+agent  script
```

Every command prints the next one. A batch is one file outside the repo (`~/dev/data-team/batches/`, or
`DATA_TEAM_HOME`), beside the saved text of each page the facts came from (`pages/`).

| Step | Command | What happens |
|---|---|---|
| Plan | `npm run data-team -- next` | Picks the next area from the queue, reads its climbs, lists the open fields. `--line verify` re-checks live values; `plan --area <id>` names an area yourself |
| Research | `brief <batch> research`, run the file with Workflow, `take <batch> research --journal <the run's transcript folder>` | Researchers return facts with quotes. `take` reads their answers out of the run's journal: the manager never retypes one |
| Evidence | `evidence <batch>` | **A script, not an agent.** Opens every cited page, looks for every quote, names the publisher, compares figures, sets each fact's level |
| Review, write, edit | `brief <batch> review`, run, `take <batch> review --journal …` | The Reviewer reads only what the script could not settle, plus one usable fact in ten. Writers get the surviving facts and nothing else. The Copy checker reads each text beside the passages its facts came from |
| Rewrite (if asked) | `brief <batch> rewrite`, run, `take <batch> rewrite --journal …` | One second writing, from the facts, by a writer who is not shown the failed text. A second failure leaves the field blank |
| Publish | the `data-publisher` role: `publish <batch>`, then `publish <batch> --apply` | Preview first. Writes go through `enrich:apply` and `runDataJob` only, one a second, re-read and compared, with an undo file |
| Record | `record <batch>` | Research log, source scoreboard, activity for the desk |

**One command per hand-off:** `npm run data-team -- advance <batch> [--journal <the last run's transcript folder>]`
works out where the batch stands from its stamps and runs every script step up to the next round of agents: it
reads the round in, checks the evidence, writes the next run file, runs the publish preview, and (called once
more after a clean preview) applies and records. It stops at each round of agents and at the preview, and a
failed step stops it. The table's commands still work one at a time.

**Two confirmed facts for one part of an object** (`access.closures`, `road.driveNote`, `emergency.notes`): remarks
add up, so both are kept, joined with a semicolon. Any other part (a phone, a land manager) with two values is left
out and listed for the owner. Until 2026-12-30 the last one silently replaced the first; 58 climbs were repaired.

**Holding one fact back.** `npm run data-team -- hold <batch> <target | @area> <field or object.part> --why "<reason>"`
keeps a fact the manager doubts out of the write and lists it for the owner; the rest of the batch goes. Use it
when a preview shows a safety value that the cited pages do not clearly tie to this place (a sheriff's number
from the next county). Run the preview again afterwards. Running any earlier step again
also throws the old preview away, so a re-checked batch is always read again before it goes live.

**A thin batch takes more climbs.** When the climbs picked have little left to find (under about eight open
fields a climb, as on a return visit to a crag), a crag gives up to twice as many climbs and the batch up to
twice as many, and one researcher takes up to twenty of them: three researchers were once spent on 64 fields.

**Two batches may overlap.** While one batch is with the reviewers, the next may be planned and researched: a
plan never hands out a climb that a batch not yet recorded is working (`record` marks the batch; a batch older
than three days no longer holds its climbs). One batch publishes at a time; a second waits for the lock.

Commands that touch the database wait for a place at the database gate (`~/dev/db-throttle`). A session that
already holds one passes `--slot <its name>`.
The place is taken in the command's own process (`scripts/data-team/gate.mjs`), under `data-team-<process id>`. A
command that was killed leaves its place behind, so each one that waits first gives back the places of data-team
processes that no longer run. Before 2026-12-31 a killed command could leave a child waiting that was then given a
place nobody released: one of the two was held for over two hours that way, with three finished batches behind it.

### Stage stamps

Each step signs the part of the batch file it produced. `publish` recomputes every signature and refuses a batch
with a step missing, or with a part that changed after it was checked. So a batch cannot skip a check and nothing
can be edited to get through one. This catches a skipped step or a hand edit; it is not a defence against forgery.

## What a fact is worth (`scripts/data-team/evidence.mjs`)

| What the script finds | Level | Written? | Locked? |
|---|---|---|---|
| Two independent publishers state it and agree | locked | yes | yes |
| One official page, for a permit, land manager, road or emergency field | locked, with an end date | yes | yes |
| One publisher, a field the owner allows to lock from one source, two others tried | locked (one source) | yes | yes |
| One publisher, found on its page | unconfirmed | yes | no |
| Publishers disagree | disputed | **no** | no: listed for the owner |
| The quote is not on the cited page | none | **no** | no |

- **The quote has to SHOW the value** (`quoteDoubt()`). Finding a quote on its page proves the page says the
  quote; it does not prove the quote says the value. Wherever a script can read the value in the quoted words, it
  does: a figure (in either unit, with a thousands comma, or spelled out), every surname, the word "free" for a
  first free ascent, and a season that is one run of months. A quote that does not show the value counts for
  nothing toward a lock, and when no quote shows it the fact goes to the Reviewer. The first real batch had six
  sport climbs about to get a "first free ascent" from a line reading only "FA:".
- **The last look.** `publish` asks the same question again of every value it is about to write, so a batch
  checked under older rules is held to today's: a value its quotes do not show is held back unless a reviewer
  read the page and confirmed it, and two publishers lock a value only when each one's quote shows it. Holding
  back is always allowed; nothing in `publish` can add to what the batch earned.
- Mountain Project, OpenBeta and Hiking Project are **one** publisher (`sources.json`: `group`).
- The Reviewer can lower a fact or turn it down. Nothing can raise one. A page only the Reviewer could open
  can support writing a fact, never locking one.
- **Nothing a reviewer doubted is written** (owner, 2026-12-26: "correct and accurate data"). A lowered fact and a
  turned-down fact are both left out, and a text built on either is written again without it; the two differ only
  in the research log. Until the first real batch a lowered fact was still written when it was not a safety
  field, which would have filed a rock type the reviewer had found contradicted on the same site.
- **The spot check is a measurement, and it steers itself.** The Reviewer reads one script-passed fact in ten. On
  the first real batch it found something wrong with 7 of the 28 it read (an overstated permit rule, an opinion
  given as fact, one description that was simply wrong). The scoreboard keeps each field's spot-check record, and
  a field that misses more than 15% of the time over 10 checks is read **one fact in three** until it stops
  (`watched()` in `learn.mjs`). The share can rise; `evidence.mjs` never lets it fall below one in ten.
- A safety field (rappels, descent, hazards, rope length) resting on one publisher goes to the Reviewer. The
  exception is a field the owner already lets one publisher settle (`single` in `fields.mjs`: the anchor, the bolt
  count): the first real batch sent 14 anchors to the Reviewer that the lock rule would have accepted as they stood.
- **A written text never locks.** Two pages can each hold a fact's quote without saying the same thing, and a
  script cannot compare two sentences the way it compares two figures. A text field is recorded in the ledger
  with its pages and stays open.
- **An answer nobody asked for is refused as it is read in** (`refusal()`): a field already filled or locked, a
  climb outside the batch, a position. It is refused there, not in the evidence step, because each step's stamp
  covers what that step wrote, and dropping a fact later changed what the research step had signed.
- **A quote found on a page that never names the climb** goes to the Reviewer: the words can be exact on the page
  for the climb next door.
- **An official field cited from a site the team has not classified** (a county parks department nobody has added
  to `sources.json`) goes to the Reviewer and cannot lock. Add the publisher to the registry, as `jeffco` was
  after the first batch, and the next batch locks from it.
- **One question, one answer** (`reviewReps()`): the same value for the same field at the same crag, resting on
  the same quotes, is one question for the Reviewer however many climbs carry it, and its verdict covers every
  copy. A researcher answers a crag-wide field once, as `@<area id>`; `take` gives it to each climb there, the
  text is written once and shared, and the template check does not count the shared text against itself.
- A site a researcher reports having tried is recognised by link or by name (`triedGroup()`), so "two others
  tried" can be met by `theCrag (403)` as well as by a link.
- Levels are checked again at publish by `validateEntry()` in `scripts/lib/research-ledger.mjs`, the rule
  `enrich:apply` enforces. The ledger and the lock rules are [research-ledger.md](research-ledger.md).

### A doubt travels, a yes does not

The Reviewer reads a shared fact once per crag, and a confirm stays at that crag, since it may rest on the page
naming it. A downgrade or reject also covers every other crag in the batch resting on the same words from the same
page, unless that crag has its own confirm. Before 2026-12-30 it did not: 58 facts in earlier batches went live
beside a copy the Reviewer had doubted. Read by hand, 34 were right (the doubt was about the other place) and 24
were taken out and unlocked (`records/undo/dt-doubted-facts-out-*`).

### Values the script turns down by itself

- **An elevation only Mountain Project gives.** The site works it out from its own pin, and its pins are never evidence
  here. On 2026-12-30, 18 of the 23 crag elevations the team had put live rested on it alone; set against the
  government ground survey at our own pin, 12 were within 30 ft and stayed, and 6 were 55 to 189 ft off and were
  blanked (`records/undo/dt-pin-elevations-out-*`).
- **A remark in place of a value**: "type not stated", or an anchor that is "newly replaced".
- **A canyon's side given as the `face`**: the east wall of a canyon faces west, so it reads backwards there.

A re-check also passes over a stored **0 pitches**: it is the catalog's default on about 185,000 climbs and means
nobody recorded a count, so a publisher saying 1 is not a disagreement for the owner.
Figures are compared in the field's own unit (115 ft is 35 m), compass words as letters, and PG13 as PG-13.

## The copy check (`scripts/data-team/copycheck.mjs`)

A text fails when any of these is true:

1. it shares a run of 8 words with a saved source page (the same number `enrich:apply` enforces);
2. it contains a whole source sentence of 4 words or more (a short sentence slips under an 8-word run);
3. the same sentence is on 3 or more climbs in the batch (a template);
4. it holds a figure that is in none of the facts it was written from;
5. it names a publisher or talks about sources;
6. an overview or beta holds a pitch-by-pitch list;
7. it rests on a fact that was not confirmed;
8. the Editor finds the source author's own WORDING in it: a shared run of six words, the author's phrase
   for an opinion or an image, or a long sentence tracked clause for clause;
9. the Editor finds a statement that none of its facts or passages supports, or that says more than they do;
10. the Editor finds it reads badly: unclear, stilted, empty, repetitive, or in the wrong field.

**The Editor (owner, 2026-12-26: "make sure the writing sounds good, is factual, and no copy plagarisim").** It took
over from the copy checker, which asked only question 8. It answers the three questions separately, so a batch says
how many texts failed each (`take … review` prints it). It never rewrites: nobody would then check its own words.
When a text fails only on 9 or 10, the second writer is told the reason (`copy.fix`); a copying failure is never
explained, for the reason below.

**Its trial (2026-12-26).** Two editors on Sonnet read 48 live texts picked at random, with 9 deliberately spoiled ones
mixed in (3 copied, 3 with an invented statement, 3 badly written) and nothing said about it. All 9 were turned down
for the fault planted. So were 16 live texts that the copy check had passed: 9 on fact, 7 on reading only, none on
copying. The usual fault of fact was a joining word: two true notes linked by a "so" or a "then" nobody stated.

The Editor does **not** fail a text for sharing facts, for following an order the ground fixes (a walk-in,
a descent), or for stating one fact in the few ordinary ways it can be said. The first test batch (2026-12-26)
set that line: under a vaguer definition it failed six texts out of six, including second writings by a writer
who had only the facts. Under this one it failed three of the same six (two first writings that reused the
source's wording, and one that kept the author's opinion) and passed three (two clean rewrites and a plainly
worded walk-in). The cure for the real failures was upstream. Researchers now hand over bare NOTES
(`start: shallow right-facing groove`), never a restated sentence, and the writer is not shown the researcher's
own restatement of the page at all, so the source's wording has no path into the text.

**It is a gate, not a coach.** The script alone passed all six of those texts, so the agent is what catches a
paraphrase. A failed text is written once more from the facts. Rewording text until a detector
passes was stopped twice in the sport fill, and rightly: a sentence tuned to slip a check is still the source's.

## How the team avoids repeat work, spreads its sources and learns (`scripts/data-team/learn.mjs`)

Committed under `data/research/data-team/`, so every session on every machine starts from what the last one knew.

- **The research log** (`log/<state>.jsonl`): one line per climb and field each time it is worked: what happened,
  which publishers were tried, and the date before which it is left alone.

  | Outcome | Left alone for |
  |---|---|
  | published | for good |
  | ready, batch only previewed | 14 days |
  | nothing published anywhere | 6 months |
  | site would not load for a script | 30 days |
  | found, could not be confirmed | 3 months |
  | text failed the copy check twice | 6 months |
  | publishers disagree | 12 months, and listed for the owner |

- **The source scoreboard** (`scoreboard.json`): per publisher, field and discipline, how often a cited page
  really showed the fact and how often the fact held up. It orders the publishers a researcher is told to try,
  keeps every third place for one that has hardly been tried, and puts a publisher that supplies more than half
  of all confirmed facts last.
- **Fields nobody publishes**: a field confirmed less than 3% of the time over 100 asks, for one discipline group,
  is no longer asked for. Every tenth batch asks for everything again.
- **Lessons** (`lessons.md`): short notes each role is briefed with, added by the manager when the same cause
  shows three times: `npm run data-team -- lesson <role> "<text>" --basis "<batch and count>"`.
  **A lesson adds know-how and never loosens a check.** Every threshold is a constant in code that
  `check:data-team` pins; changing one is the owner's decision.

## The queue: every state and province, every discipline

`next` reads the newest coverage audit (`audits/coverage/`, refreshed by `npm run audit:coverage`): 1,297 regions
and crags ranked by how much is missing on the climbs people use most. A state's claim on the next batch is what
it still lacks divided by the turns it has had, so large states get more batches and no province is left out.
Inside a state the areas take turns too: an area's rank is what it lacks divided by the visits it has had, and an
area whose fill published fewer than 10 fields rests for 90 days.
Every fourth batch goes to the mountain disciplines. Within an area the most-used climbs go first, and the area
itself is a target beside them.

## Which fields a climb has

**The app's rule, not the team's.** `relevant()` in `scripts/data-team/fields.mjs` asks `lib/fieldScope.js`, the one
rule the edit sheet and the route page share, so a field is researched exactly where the page draws it: a scramble
and a walk-up have a descent and route sections but no rack, rope or rappels; a Class 1-3 walk-up has a rope only
when `glacier_travel` is yes; bolts are asked on sport, trad and aid; a single sport pitch has no descent; waterfall
ice takes the crag page and alpine ice the mountain plan; a boulder has a landing, pads and a start, and no anchor.
A field the app has merged into another (`pro_tips` into beta, `best_season` into the season guidance,
`rappel_count_note` into the rappel table) is re-checked where one is stored and never filled where none is.
The registry kept its own gating until 2026-12-26; an audit that day found it wrong in fifteen places. The
self-test pins the rule for every kind of climb.

Each field's one line in the registry is what the researcher and the writer are told it holds, so that line says
the value's form (a French alpine grade, a bare roman numeral, a window with no sentence), its limit, its row keys
(`pitch_detail`, `rappel_detail`, `approach_variants`, `bivy`) and what belongs in another field.

**Three columns are objects, never a sentence:** `timing`, `crowds` and `seasonal_hazards` (`lib/objKeys.js`).
`crowds` is researched key by key; `timing` (a figure with one source, the planner) and `seasonal_hazards` (nested)
are not filled by the team. Four cells were written as sentences on 2026-12-26 and set back to blank the same day
(`records/undo/dt-2026-12-26-object-cells-back-to-blank-*.json`).

**Not the team's:** coordinates, tracks and waypoints (the open-data pass), the trip plan (`itinerary`),
`rack_items`, `partner_requirements`, and the classification columns, which are re-checked and never filled.

## Re-checking live data

- **Facts** (`--line verify`, role `data-auditor-facts`): the same pipeline, except the researcher is not told the
  stored value. A script compares afterwards. A live value two publishers confirm is locked as it stands; one they
  contradict is listed for the owner. Nothing is written to a page.
  A re-check compares VALUES only (a grade, a count, a length, an aspect, a name): written text and row lists are
  left out of the batch, because a script cannot say whether a stored paragraph and a fresh fact agree, and no
  writer or editor runs. A stored first-ascent line is compared up to its "FFA" or "FWA", not past it.
  A first-ascent line or parking name that STARTS with what the publisher says (then a date, or more words) agrees.
- **Wording** (`next --line proofread`, role `data-live-editor`, `scripts/data-team/proofread.mjs`; owner,
  2026-12-26: "add an editor agent that reviews already written text"). It reads every written text on up to 20
  climbs and their areas together, with each climb's stored figures beside them, and asks: does it read well, does
  it agree with the rest of the page, is it ours?
  - *Reads badly*: the writer words it again from the text itself, and the live editor compares the two. It is
    written only when the facts are the same and it reads better; a script also refuses a changed figure or row.
  - *Contradicts a figure or another text*, or *reads as lifted*: listed, never reworded. Nobody on this line can
    know which side is right, and rewording a lifted text would only disguise it.
  - It never blanks a live text, never adds a fact, and leaves alone a locked value and any climb or area a climber
    has edited. `data/research/data-team/proofread.jsonl` keeps a fingerprint of each text read, so a text is read
    again only after it changes.
  - The whole line moves with `advance`: read, reword, preview, then apply.
  - First batch (2026-12-26, Colorado): 73 texts read, 66 passed, 7 read badly, none contradicted the page. 4 were
    reworded and 3 kept, because the new version lost a detail or was no better.
- **Rules** (`npm run data-team -- audit`, role `data-auditor-rules`): the next of the repo's read-only `audit:`
  scripts in rotation, with the size of its output compared with the last run.

## The dashboard

`data_team_activity` (migration 0695): one row per finished step with counts, and one scoreboard row per batch.
Admins read it; only the service key writes. A row is saved on the machine first and sent when a command holds
the database gate, so nothing is lost while the table or the database is unavailable
(`npm run data-team -- sync` sends what is waiting).

## Running it

- By hand, as the main session: `claude --agent data-manager`, then "run the next batch".
- **By itself** (owner, 2026-12-30: "figure out a way to set them up automatically", "start them more often"). The agent
  team's manager keeps four data sessions going (`dataTeamPass()` in `scripts/data-team/auto.mjs`, called by
  `scripts/system-watch.mjs` every five minutes): when one ends, the next pass starts another.
  - Each session is a `data-manager` that does one rhythm (three fills, a re-check, a proofread, a rules audit) and
    ends. It runs on Opus, because nobody else reads the previews before they are applied. A preview writes a reading
    sheet (`~/dev/data-team/runs/<batch>-read.txt`): every value to be written, beside the quotes it rests on.
  - Limits, in `scripts/system-team/config.json` › `dataTeam`: 4 at once, 40 starts in 24 hours, none while memory is
    short. After two sessions in a row that end within 15 minutes (a usage limit, a fault) the next waits 2 hours.
  - They share one checkout, `~/dev/climbmatch-data-team`. `scripts/data-team/lock.mjs` lets one plan or publish at a
    time (so the team holds one place at the database gate, never two), and one write the records at a time. An area or
    climb in another session's open batch is passed over.
  - Every 4 hours the manager sends the research log, scoreboard, queue and undo files to main in a pull request, and
    merges it when every check passed. It refuses one that touches anything else. A conflict or a red check is
    reported in the daily summary and left for a person; the sessions carry on.
  - **Stop them:** *Pause the team* on the Review desk, or `"enabled": false`. A running session finishes its rhythm.
  - Do not also run batches from another checkout for long: its scoreboard and queue would conflict with these.
- **Each role names its model and its effort** (owner, 2026-12-26), and `check:data-team` pins both. A role that
  names neither inherits the session's: the first test agents ran bulk reading at the build session's highest
  effort.

  | Role | Model | Effort | Why |
  |---|---|---|---|
  | researcher, facts auditor | Sonnet | medium | High volume reading (owner's rule for long data loops); a script checks every quote afterwards |
  | reviewer | Opus | high | Few facts, and it decides the safety ones |
  | writer | Opus | medium | Small input; the wording is what a climber reads |
  | editor | Sonnet | medium | Applies written tests to three questions |
  | live editor | Sonnet | medium | Applies written tests to a page; compares a rewording with the original |
  | publisher | Haiku | low | Runs one command and reads its result; the scripts hold the rules |
  | rules auditor | Sonnet | low | Runs an audit and summarises it |
  | manager | Sonnet | medium | Follows a runbook |

- Starting an agent costs about 40,000 tokens before it reads a word (measured on the test batch), so the team
  uses few agents with full loads: up to 10 climbs of one crag per researcher, 30 questions per reviewer
  (sorted so one reviewer's facts share pages), 8 climbs per writer.

## The first real batch (2026-12-26): what it cost and what it found

`dt-2026-12-26-fill-001`: 20 sport and trad climbs at two Clear Creek Canyon crags (Colorado) and the two crags
themselves, 472 blank fields asked.

| Step | Agents | Tokens | Time | Result |
|---|---|---|---|---|
| Research | 3 | 261,000 | 7 min | 291 facts with 321 citations, 12 publishers; 242 fields reported dry |
| Evidence (script) | 0 | 0 | 1 min | 313 of 321 quotes found on their pages; 4 facts disputed |
| Review, write, edit | 9 | 498,000 | 4 min | 68 questions: 41 confirmed, 26 lowered, 1 turned down; 110 texts |
| Second writing | 6 | 288,000 | 1 min | 47 texts written again: 24 passed, 23 left blank |
| Publish (script) | 0 | 0 | 3 min | **167 fields written, 26 locked**, 10 held back at the last look, 2 for the owner |

About 6,300 tokens a field written. What it taught, all now in the scripts and pinned in `check:data-team`:

- **The spot check earns its place.** The reviewer found a problem with 7 of the 28 script-passed facts it read.
- **Most of the cost is starting agents, not reading.** The second writing spent 288,000 tokens on 27 texts.
  Sending fewer, fuller briefs is the lever; a second writing for a handful of texts is the first thing to trim.
- **One publisher carried 61% of the confirmed facts** (Mountain Project). The scoreboard now ranks the others
  ahead of it in the next briefs for the fields they have filled.
- Sites the script could not read (SummitPost, rakkup) cost 8 citations; none was written from.

## Limits to know

- Sites that refuse scripts (SummitPost, Peakbagger, Mountaineers, CascadeClimbers, WTA, theCrag) are read only
  when Firecrawl has a key and credits ([scraping.md](scraping.md)); otherwise a fact resting only on them waits
  for a browser pass and shows as *Site would not load for a script*.
- The evidence script finds a quote by its words. A page that states a fact only in a table image or a PDF scan
  reads as "not on the page".
- The copy check sees only pages the batch cited. Text that matches a page nobody cited is caught later by
  `npm run audit:copied-prose -- --live`, run by hand: it fetches every cited page again, so it is not in the rotation.

## A text that could not be compared is not written (2026-12-27)

The Editor and `enrich:apply` both compare a text with its source page. When every fact behind a text rests on
pages no script could read, neither had anything to compare, and the text used to go live on the reviewer's reading
alone. `publish` now holds such a text back ("its source pages could not be read by a script"). 25 of 910 texts already
live were in that state; an independent comparison with the pages passed 13 distinct texts and questioned 3 (one
close in wording, two saying more than the page), and those 3 cells were set back to blank through `runDataJob`.

More rules from the same day:

- **A scramble is never roped.** A gear line (`what_to_bring`, `detailed_rack`, `pro_tips`, `rope_note`) on a
  scramble or a Class 1-3 route that mentions a rope, rappel, belay or harness is held back at publish.
- **One rope only, and Rack is the protection only (2026-12-30).** `shapeErrors` refuses a `rappel_detail` with a
  station past 37 m, two-rope wording in `rappel_detail`, `rappels` or `rappel_count_note`, and a `detailed_rack`
  sentence that names gear which is not rack (a helmet, tape, the water below). The tests are the audits' own
  (`scripts/lib/rope-and-rack-rules.mjs`), so what the team may store and what `audit:rappel-one-rope` and
  `audit:rack-items` fail are one question. A two-rope descent gets no station list; `rappels` takes the fixed
  sentence *A single rope does not reach the stations on this descent, and no single-rope stations are recorded.*
- **`start_type` is `Sit` or `Stand`.** The app shows it as a short Start figure and the edit form offers those two.
  The starting holds belong in `beta`. The first bouldering batch returned ten hold descriptions; all were held.
- **Several small places share a researcher.** A place with fewer than 4 climbs in the batch is bundled with its
  neighbours, up to 6 climbs a researcher (a batch of 20 peaks planned 19 researchers; it ran with 7).
- **An operator's or county's own site is added to `sources.json` as official before the review round** when most
  reviewer questions ask whether it is the land manager's page (Ouray: 261 questions became 144).

## The safety texts that went live before the Editor (2026-12-26)

The Editor re-read every live text the team had written about hazards, descents, rappels, gear and permits: 318
distinct texts, 66 turned down (38 on fact, 28 on reading only, none copied). Each was written once more and read
again. 49 took the new wording, 3 had only the faulty sentence cut, 5 went blank, and 9 stayed as they were: their
facts were right, only the phrasing was clumsy, and **a true warning is not taken off a live page for its style**.
In a new batch a second failure still means blank, because nothing is there to lose. Undo file:
`records/undo/dt-editor-safety-texts-*.json`. The other texts from before the Editor (overviews, beta, cruxes,
walk-ins) have not been re-read.
