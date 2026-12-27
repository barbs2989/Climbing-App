# AI services

Outside computer services that read something and give a judgement: an AI text model (Claude) and an image checker (Amazon Rekognition). They screen what climbers post, and they help check the edits climbers send. None of them runs on the climber's device.

## What it does

There are three uses.

| Use | Service | What is sent | What comes back |
| --- | --- | --- | --- |
| Screening new text | Claude Haiku 5.5, by its programming interface | The words of the post, message, comment or other item, and its kind. No author name or id is added. At most 12,000 characters | Allow or hold, a category, a confidence and a one-line reason |
| Screening pictures | Amazon Rekognition | The picture itself, only if it is stored in our own file store | Labels for unsafe content |
| Checking climbers' edits | Claude, run on the owner's Mac | The climb or area, the field, what the page says, what the climber suggests and their note, and how many climbers sent it | Agree, disagree, partly or unsure, with sources |
| Advice on safety reports | Claude, on the owner's Mac, with no tools | What kind of thing, the reason, the reporter's note (1,500 characters), the copied text (4,000), how many reports, the account's standing | A suggestion for the owner |

Words that people wrote are sent as they are. If someone typed a name or number in them, that goes too.

## Step by step

**Screening**
1. A climber posts. The database first checks its own list of banned terms.
2. If the item is still visible, the database calls the background function `screen-content` with a signed request.
3. The function reads the item and sends the text to Claude.
4. A "hold" with confidence 0.7 or more hides the item for a person to decide. If the model declines to read it, it is held too.
5. Otherwise the pictures go to Rekognition: at most 8 from a list, each under 5 MB, keeping labels of 80% confidence or more. Explicit, nude, sexual, violent, disturbing or hate-symbol labels hold the item.

**The review autopilot, hourly**
1. It takes up to 15 waiting items.
2. Each goes to Claude Sonnet twice: a researcher, then a sceptic who reopens the cited pages. Only web search and web reading are allowed.
3. Items with a single source get a deeper pass by Claude Opus, up to 5 a run.
4. Fixed rules in our code, not the model, decide what happens. Only a two-source result changes a page.
5. Up to 10 safety reports get a suggestion. Nothing acts on it.

## States and edge cases

- No `ANTHROPIC_API_KEY`: text is not screened by the model. No AWS keys: pictures are not screened. The term list still runs.
- The same content is screened at most once in 7 days; at most 2,000 screenings an hour. If that counter cannot be read, nothing is screened.
- A private trip report is not screened.
- A service error: the function logs it and stops. The climber sees nothing and the item stays up.
- A picture that cannot be downloaded is skipped.
- A research call is stopped after 15 minutes (25 for the deeper one). With no answer the item waits for the next run.
- A safety report that may concern a child or sexual content is never sent. The owner handles it alone.
- Nothing is cached; each verdict is saved in the database.

## Rules

- Screening can hold an item. It cannot delete, restore or act on an account.
- The result is never told to the poster's device.
- The text to be judged is marked as data, and the model is told not to follow instructions inside it.
- Images in safety reports are not sent for advice.
- Keys: `ANTHROPIC_API_KEY`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` on the server. The signed call uses `SCREEN_HOOK_SECRET`. The autopilot uses the `claude` program installed on the Mac.
- Cost, as written in `docs/SAFETY-AND-MODERATION-PLAN.md`: about $0.06 per 1,000 messages for text and about $1 per 1,000 images.

## Reads and writes

Screening reads the posted item's table (messages, crew messages, group posts and events, comments, climb logs, groups, topos, topo lines, lists), writes a hold through `screening_hold`, and counts in `edge_rate_events`. The autopilot writes `review_ai_verdicts` and `safety_ai_suggestions`, and calls the same approve and turn-down functions the owner's buttons call.

## What else changes

A held item disappears for others until a person decides. An approved edit changes the climb page.

## Limits and known gaps

- Videos are not screened by either service.
- Looks wrong: `supabase/functions/screen-content/index.ts` counts the "once per content" limit (lines 145-148) before calling the model. If the call then fails, the same content is not screened again for 7 days.
- The team agents and the nightly review workflow also use Claude; they are described elsewhere.
- Not confirmed: whether the screening keys are set on the live server, and what the autopilot's Claude use costs.

## Where the code is

- `supabase/functions/screen-content/index.ts`
- `scripts/review-autopilot.mjs`: `askClaude()`
- `scripts/lib/review-ai.mjs`: `researchPrompt()`, `skepticPrompt()`, `deepPrompt()`, `decide()`
- `scripts/lib/safety-ai.mjs`: `safetyPrompt()`; `lib/safetyRules.js`: `neverSend`
- `scripts/review-autopilot-cron.sh`: the hourly run
