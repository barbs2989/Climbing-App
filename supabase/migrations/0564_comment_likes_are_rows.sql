-- A like on a comment is a ROW, one per climber, and comments.likes is a count the database keeps.
--
-- THE BUG. Liking a comment wrote `update comments set likes = <n>` from the client. The only
-- UPDATE policy on comments is "edit own comment" (author only), so on anyone ELSE's comment RLS
-- matched zero rows, PostgREST's .single() errored, the like reverted and the climber read
-- "Couldn't save your like — try again." Every like on another climber's comment failed, on every
-- surface (route discussion and its sub-tabs, pitches, photos, areas, group posts, trip reports):
-- they all share one likeComment() in ClimbMatch.jsx. 0069's NOTE ON LIKES had already called the
-- counter the wrong shape: it cannot say who liked what, so the viewer's own like lived only in
-- React state and was gone on reload.
--
-- WHY NOT comment_reactions (0096). That table is per-person already, but its primary key is
-- (comment_id, user_id): one reaction per climber per comment. The thread draws Like and the
-- emoji reaction as two separate things you can both give (a "Liked · 3" link and a reaction
-- pill), so a 'like' kind there would make liking DELETE your emoji reaction and vice versa.
-- A like gets its own table with the same shape and the same read rule.
--
-- EXISTING COUNTS. Since 0069 only a comment's AUTHOR could update its row, so every like that
-- ever landed was the author liking their own comment (production on 2026-12-02: 8 comments, 1
-- with likes = 1). Each such comment gets one row for its author and the count is recomputed from
-- rows, so after this file the number is exactly the rows and nothing is unattributed. (A count
-- above 1 could only be the same author toggling across reloads, which a per-person row cannot be.)

create table if not exists comment_likes (
  comment_id uuid not null references comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
-- "Which comments did I like" filters on user_id; the primary key leads with comment_id.
create index if not exists comment_likes_user_idx on comment_likes (user_id);

alter table comment_likes enable row level security;

-- Readable where the comment is: the subquery runs under the caller's RLS on comments, so a like
-- on a private group's comment is as private as the comment (the 0258 rule for reactions).
drop policy if exists "comment likes read where the comment is" on comment_likes;
create policy "comment likes read where the comment is" on comment_likes for select
  using (exists (select 1 from comments c where c.id = comment_likes.comment_id));

-- Only as yourself, only on a comment you can read, and not on the comment of someone who has
-- blocked you (kudos' rule, 0095's profile_owner_blocked_me).
drop policy if exists "comment likes insert own" on comment_likes;
create policy "comment likes insert own" on comment_likes for insert
  with check (
    auth.uid() = comment_likes.user_id
    and exists (select 1 from comments c
                 where c.id = comment_likes.comment_id
                   and not profile_owner_blocked_me(c.user_id))
  );

-- A suspended or banned account cannot add one (0264), written out so check:rls reads it.
drop policy if exists "restricted accounts cannot post" on comment_likes;
create policy "restricted accounts cannot post" on comment_likes as restrictive for insert
  with check (is_active_user(auth.uid()));

-- Unliking is deleting your own row. No UPDATE policy: a like has nothing to change.
drop policy if exists "comment likes delete own" on comment_likes;
create policy "comment likes delete own" on comment_likes for delete
  using (auth.uid() = comment_likes.user_id);

-- Backfill (see EXISTING COUNTS above), then make the count the number of rows. Runs before the
-- triggers below exist, so neither double-counts it. No-op on an empty preview database.
insert into comment_likes (comment_id, user_id)
select c.id, c.user_id from comments c
 where c.likes > 0 and c.user_id is not null
on conflict do nothing;

update comments c set likes = coalesce((select count(*) from comment_likes l where l.comment_id = c.id), 0)
 where c.likes is distinct from coalesce((select count(*) from comment_likes l where l.comment_id = c.id), 0);

-- The count follows the rows. Security definer because the liker may not update someone else's
-- comment; it touches only `likes`, so the screening triggers (text unchanged) do not run.
create or replace function comment_likes_count() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform set_config('app.comment_likes_counting', 'on', true);
  if tg_op = 'INSERT' then
    update comments set likes = coalesce(likes, 0) + 1 where id = new.comment_id;
  else
    update comments set likes = greatest(coalesce(likes, 0) - 1, 0) where id = old.comment_id;
  end if;
  perform set_config('app.comment_likes_counting', '', true);
  return null;
end;
$$;
revoke all on function comment_likes_count() from public, anon, authenticated;

drop trigger if exists comment_likes_count on comment_likes;
create trigger comment_likes_count after insert or delete on comment_likes
  for each row execute function comment_likes_count();

-- And nothing else moves it: an author's own update (the old client path, or any hand-written
-- one) keeps the stored count, and a new comment starts at 0.
create or replace function comments_guard_likes() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if coalesce(current_setting('app.comment_likes_counting', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.likes := 0;
  else
    new.likes := old.likes;
  end if;
  return new;
end;
$$;

drop trigger if exists comments_guard_likes on comments;
create trigger comments_guard_likes before insert or update on comments
  for each row execute function comments_guard_likes();

-- Confirm -- expect the table, 4 policies, and every count equal to its rows:
--   select policyname, cmd from pg_policies where tablename = 'comment_likes' order by cmd;
--   select count(*) from comments c where c.likes <> (select count(*) from comment_likes l where l.comment_id = c.id);
