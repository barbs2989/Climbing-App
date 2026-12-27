-- 0696: a restricted account can take down its own comment, replies or not.
--
-- 0675 says a suspended or banned account "may take its own things down" and leaves DELETE alone for that reason.
-- But a comment that has replies is not deleted: the app empties it and marks it `deleted` (lib/db-comments.js,
-- deleteComment), so the replies of other climbers stay. That is an UPDATE, and 0675's rule on `comments` refused
-- every update from a restricted account. So such an account could remove a comment nobody had answered and could
-- not remove one that had been answered: the one somebody is most likely to want gone.
--
-- The rule now lets through exactly that one update: the row ends up emptied and marked deleted. Anything else a
-- restricted account sends (new text, an un-delete) is still refused with an error the app shows. "edit own comment"
-- still decides WHOSE comment it is; this policy is restrictive, so it only ever narrows.
drop policy if exists "restricted accounts cannot edit" on public.comments;
create policy "restricted accounts cannot edit" on public.comments as restrictive for update
  using (true)
  with check (public.is_active_user(auth.uid()) or (deleted and text = ''));
