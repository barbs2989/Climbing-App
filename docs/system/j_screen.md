# Content screening

Screening checks what climbers write and post, and hides anything that looks like a clear violation until a person decides. This part is the background function `screen-content`, the second of two layers. The first is a word list inside the database.

## What it does

- A word list (the table `screening_terms`) is checked as a row is saved. A match holds the item before anyone else sees it.
- `screen-content` then reads text with an AI model, and images with an image-checking service.
- It can only hold an item and file it for review. It never removes or restores content and never acts on an account.

It covers direct messages, crew messages, group posts, group events, comments, trip reports, groups, topo photos, lines drawn on topos, and lists.

## Step by step

1. A climber saves something. The trigger `screen_floor` checks the word list. A match sets the item to "held".
2. The trigger `screen_after_insert` runs next. It runs for a new item, or when the screened words change. A held item gets a report and a log entry right there, and the function is not called.
3. For a visible item, the database calls `screen-content` with the kind, the id and a signature (time, kind and id, signed with a shared secret; good for 10 minutes).
4. The function verifies the signature and reads the row.
5. It stops if the row is gone, already held or removed, or a private trip report.
6. It joins the text fields, cut at 12,000 characters.
7. It takes up to 8 photo links, and only those in this project's own file store.
8. It stops if neither the matching key nor anything to check is present.
9. It checks limits: one screening per item and content in 7 days, and 2,000 screenings an hour in all.
10. Text goes to the model `claude-haiku-5-5` with fixed rules. It answers "allow" or "hold" with a category, a confidence and a one-sentence reason.
11. It holds the item if the answer is "hold" with confidence 0.7 or more. It also holds it if the model refuses to read it.
12. Images up to 5 MB go to the image service. Labels of 80 confidence or more for explicit, nudity, sexual, violence, disturbing or hate symbols hold the item.
13. A hold calls `screening_hold`, which hides the item, files a report as "Automatic screening" with a copy of the text, and logs `auto_hold`.

The categories the model may use: harassment, hate, sexual, minor safety, threat, self-harm, spam or scam, private information, dangerous misinformation.

## States and edge cases

- Climbing slang ("send it", "death route") and ordinary swearing are named in the model's instructions as allowed. When unsure it is told to allow.
- Every accepted call gets the same reply, so the caller never learns the result.
- A missing model key skips the text check; missing image keys skip images. The word list still works.
- A private trip report is not screened until it stops being private.
- An image that cannot be fetched or is over 5 MB is skipped.
- If the limit records cannot be read, nothing is screened.
- A failure inside the function answers 500 and is written to its log. There is no retry. The climber's post is not affected.
- If the database cannot make the call, the post is still saved.

## Rules

- A call with no valid signature is refused. If the function's secret is missing, every call is refused.
- The content is given to the model as data, with an instruction never to follow anything inside it.
- Only files in the project's own storage are fetched.
- Only an admin can restore or remove held content (`moderate_content`).

## Reads and writes

- Comments, messages (`messages`, `crews_messages`), groups (`groups`, `group_posts`, `group_events`), climb logs (`climb_logs`), photos and topos (`topos`, `topo_lines`), lists (`user_lists`) and profiles: the rows are read and the `moderation` column is changed.
- Safety and moderation: `user_reports` and `moderation_actions` are written; `screening_terms` is read.
- App health and settings: `app_settings` (the address `screen_hook_url`), `app_secrets`, `edge_rate_events`.
- AI services: the Anthropic model for text, AWS Rekognition for images.

## What else changes

A held item disappears from other climbers' screens. It shows in the safety section of the Review desk. Held comments do not send phone notifications, because the comment push waits 45 seconds and re-checks. The review autopilot may later add an AI suggestion beside the report.

## Limits and known gaps

- Holds from screening do not send the safety email; that email is only for reports a climber files.
- Videos are not screened by this function.
- Photos and profile fields outside the list above are not covered by it.
- There is no record of a screening that failed, apart from the function log.
- Deploying the function and setting its keys are done by hand.
- Not confirmed: whether the model and image keys are set on the live project.

## Where the code is

- `supabase/functions/screen-content/index.ts` – `KINDS`, `SYSTEM`, `hold()`, `verifyHook()`.
- `supabase/functions/_shared/hooksig.ts`, `supabase/functions/_shared/ratelimit.ts`.
- `SUPABASE_FUNCTIONS.sql` – `screen_floor`, `screen_after_insert`, `screening_match`, `screening_text`, `screening_hold`.
- `supabase/migrations/0265_screen_new_content.sql`, `supabase/migrations/0429_sign_screen_hook.sql`, `supabase/migrations/0492_topo_lines_are_moderated.sql`.
