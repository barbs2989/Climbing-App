-- 0693: safety_ai_suggestions — what the AI SUGGESTS for a report about a climber or what they posted, shown to the
-- owner beside the report on the Review desk's Safety section (review.html#safety).
--
-- Owner decision 2026-12-26: the AI advises on REPORTED chats and climber interactions; it never decides. It reads
-- only what a report already holds (the reason, the reporter's note, the server's copy of the reported text), never
-- an unreported message, never an image, and never a report about a child or sexual content (the desk's written
-- rule: "Never send such an image to any AI tool"; scripts/lib/safety-ai.mjs neverSend). One row per report.
--
--   * ADVICE ONLY. Nothing reads this table to act: content is still removed, hidden or kept through
--     moderate_content, and an account suspended or banned through set_account_standing, each is_admin()-checked
--     and pressed by a person. No function, trigger or script may act on a row here.
--   * Read: admins only (it restates a private report). No insert/update/delete policy: only the service key
--     writes (scripts/review-autopilot.mjs), so a client cannot plant a suggestion.
--   * `report_hash` is a fingerprint of what was read; a report whose text changed is suggested on again.
--   * Deleted with its report.

begin;

create table if not exists public.safety_ai_suggestions (
  report_id      uuid primary key references public.user_reports(id) on delete cascade,
  report_hash    text not null,
  summary        text not null check (char_length(summary) between 1 and 600),
  rule           text not null check (rule in ('threat_or_danger', 'harassment_hate_or_private_info', 'spam_scam_or_fake', 'unsafe_or_false_information', 'not_a_rule_break', 'unclear')),
  content_action text not null check (content_action in ('remove', 'hide', 'keep', 'none')),
  account_action text not null check (account_action in ('none', 'suspend', 'ban')),
  urgent         boolean not null default false,
  reasoning      text not null check (char_length(reasoning) between 1 and 1200),
  model          text,
  checked_at     timestamptz not null default now()
);

comment on table public.safety_ai_suggestions is
  'The AI''s SUGGESTION for one safety report (0693): a summary, the rule it thinks applies and what it would do. Advice only: the owner acts on review.html#safety. Admin read; service key writes.';

alter table public.safety_ai_suggestions enable row level security;
drop policy if exists "safety suggestions read by admin" on public.safety_ai_suggestions;
create policy "safety suggestions read by admin" on public.safety_ai_suggestions for select
  using (public.is_admin((select auth.uid())));

revoke all on public.safety_ai_suggestions from anon;
revoke insert, update, delete on public.safety_ai_suggestions from authenticated;

commit;

-- VERIFY:
--   select count(*) from public.safety_ai_suggestions;                                  -- 0 until the first run
--   select policyname, cmd from pg_policies where tablename = 'safety_ai_suggestions';  -- one select policy
