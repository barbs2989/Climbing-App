# How it works: one page per part of the System map

Every part of the Review desk's System map has a page here, `docs/system/<part id>.md`, that says how that part
works down to the small details. The chart shows the page when the part is opened ("How it works"), the team's
agents read it before they change the part, and the nightly reader compares it with the code. `check:system-map`
fails when a part has no page, when a page lacks a section, or when a page does not name something the map says
the part holds (a table, a file, a background function, an outside address, a workflow).

The page is written FROM THE CODE, not from memory and not from another document. The feature documents in
`docs/features/` are a good way in (CURRENT_STATE.md says which one covers an area), but they are long and some
lines in them are old: a sentence goes on a page only after the code that does it has been read.

## What to start from

    node scripts/build-system-map.mjs --part <id>

prints what the map knows about the part: what it holds, its files, what it needs and what needs it. For a screen,
`files` are the components the screen starts from; follow what they render. For app code, `fileList` is the
`lib/db-*.js` file or files. For a database part, `tables` are its tables: read them in `SUPABASE_SCHEMA.sql`
(columns, policies) and `SUPABASE_FUNCTIONS.sql` (triggers and functions), which are generated from the live
database. For a job, `functions` are under `supabase/functions/<name>/` and `crons` are database schedules.

## The page

A first line `# <the part's label, exactly as the map has it>`, one short paragraph saying what the part is for,
then these eight sections, with exactly these headings, in this order:

    ## What it does
    ## Step by step
    ## States and edge cases
    ## Rules
    ## Reads and writes
    ## What else changes
    ## Limits and known gaps
    ## Where the code is

- **What it does.** Everything a climber can see and do here, control by control (a screen); every job the code
  does (app code, a job, a release step); every table and what each important column means (database); every
  address and what we ask it (an outside service).
- **Step by step.** The main things that happen here, each as numbered steps from the tap (or the schedule, or the
  merge) to the result, naming what is read and written on the way.
- **States and edge cases.** Loading, could not load, nothing here; a guest and a signed-in climber; offline; the
  first time and the hundredth; a missing value; the limits (how many, how long, how big) with their real numbers.
- **Rules.** Who may do what and what is refused, with the words the climber is shown. For a table: who can read
  and who can write, as its policies say. Privacy rules that apply here.
- **Reads and writes.** Every table, file store, background function and outside service this part touches, and
  what for. This is the section the map checks: name each one the map lists for the part.
- **What else changes.** What happens elsewhere because of what happens here: a notification, a count, another
  screen that now shows something different, a job that picks it up later.
- **Limits and known gaps.** What it does not do, what is parked, what could not be confirmed from the code
  (say "Not confirmed: ..." rather than guess). A fault you notice while reading goes here too, marked
  "Looks wrong: ...", with the file and line.
- **Where the code is.** The files and the main components and functions, as `path/to/file.js` and `name()`.

A section with nothing to say keeps its heading and one line saying why (for example "Nothing here: this table is
written only by the manager's script.").

## How to write it

- Plain words and short sentences: the owner reads these, not only programmers. Say what a thing is before using
  its name. Call screens and buttons what the app calls them on screen.
- Small details are the point: the exact limit, the exact words of a message, what the empty list says, what
  happens on the second tap, which setting changes it. If the code has a number, the page has the number.
- Names of code in backticks: `crew_members`, `saveCrew()`, `lib/db-crews.js`. A file path is written from the
  top of the repository and must exist.
- No guessing, no "probably", no "should". If you did not read the code that does it, it is not on the page.
- Do not copy sentences from `docs/features/` or from comments in the code; say it in your own plain words.
- Nothing personal: no names, emails or ids of real people, no keys, no addresses of private dashboards.
- **A way to reach what is not yours is never written here.** This repository is public, and the desk's files are
  served publicly. A fault that would let someone read, change or delete another climber's data, get into a
  private group or crew, or get round moderation goes to the owner only, with
  `node scripts/system-incident.mjs found <part id> "<title>" "<detail>"` (a row only an admin can read). It
  is written on the page, as an ordinary rule, once it is fixed.
- 500 to 2,500 words, as long as the part needs. Lists and short tables are fine. No pictures.

A pull request that changes how a part works changes its page in the same pull request. A new part needs a page
before the build passes; a table, file, function, schedule, workflow or address added to a part fails the build
until the part's page names it.

## What the build checks

`npm run check:system-map` reads every page the way the desk does (`lib/mini-markdown.mjs`) and fails when: a
part has no page; the first line is not the part's label; the eight headings are missing, renamed or out of
order; a section is empty; the page is under 2,500 characters; the page does not name something the map says
the part holds; or a file path in backticks does not exist. It cannot check that a sentence is TRUE: that is the
night reader's job (one part a night, page against code) and the job of whoever changes the part.
