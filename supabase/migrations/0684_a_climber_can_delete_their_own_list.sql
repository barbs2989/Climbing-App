-- 0684: a climber can delete their own custom list.
--
-- 0092 left this rule out on purpose: "the UI has no way to delete a list ... Add one alongside the affordance, not
-- before it." Logbook › Objectives now has *Delete this list*, so this is the rule it needs. Own rows only. As 0675 says,
-- DELETE is not refused to a restricted account: it only takes the climber's own words away.
--
-- Safe to run twice, so the merge may replay it.

drop policy if exists "user_lists delete own" on public.user_lists;
create policy "user_lists delete own" on public.user_lists for delete
  using ((select auth.uid()) = user_id);

-- Confirm: select policyname, cmd from pg_policies where tablename = 'user_lists' and cmd = 'DELETE';  -- one row
