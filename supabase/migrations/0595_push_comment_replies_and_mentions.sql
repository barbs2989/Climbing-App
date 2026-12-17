-- 0595 — A REPLY TO YOUR COMMENT, and an @MENTION of you, as a PHONE PUSH (owner, 2026-12-09: "do what you recommend").
--
-- The discussion grill (2026-12-02) found the comments table nearly empty (8 rows): a question asked in a thread sat
-- unanswered because nobody heard when someone answered. The bell now says so (fetchCommentAlerts, lib/db-comments.js),
-- but only to a climber who opens the app. The push plan (0562) kept replies in-app because neither existed then; this
-- adds the two that wait on YOU:
--   h. someone replied to a comment of yours   -> discussion switch -> opens that thread
--   i. someone wrote your @handle in a comment -> discussion switch -> opens that thread
-- "A new comment in a thread you posted in" stays in the bell only: it is not waiting on you, and a busy route would buzz.
--
-- Every push still passes push_enqueue: the allow-list, a device, NEITHER side blocked, the DISCUSSION switch
-- (notification_state.prefs 'discussion', the bell's own switch), the hourly cap. A mention is by HANDLE only: a first
-- name is not unique (the bell takes "@First" only from a friend; a phone is the wrong place to guess). Nobody is pushed
-- a comment they could not read in the app: a group post's thread reaches only the group's active members (0258's rule).
-- A comment that is held or removed by moderation, or deleted, pushes nothing. The trigger swallows its own failure: a
-- push must never cost a climber their comment.
--
-- The tap opens '?push=comment&id=<comment id>'; the app reads the comment and opens the thread where it lives (route on
-- the tab that holds it, area, group post, trip report), exactly as a tap on the bell's alert does.
--
-- SAFE BEFORE 0562 IS LIVE: plpgsql resolves push_enqueue / push_name when it RUNS, and the trigger returns at once when
-- push_subscriptions does not exist.

begin;

-- Where a comment lives, in words for a lock screen: its climb, its area, its group, or a trip report.
create or replace function public.push_comment_place(p_target text) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_base text := coalesce(p_target, '');
  v_name text;
begin
  if v_base like 'gp\_%' then
    select g.name into v_name from group_posts p join groups g on g.id = p.group_id where p.id::text = substr(v_base, 4);
    return coalesce(v_name, 'a group');
  end if;
  if v_base like 'tr\_%' then return 'a trip report'; end if;
  -- A photo, a pitch or one of a route's old per-tab threads (lib/routeThread.js) lives on the route.
  v_base := regexp_replace(v_base, '__photo__.*$', '');
  v_base := regexp_replace(v_base, '_pitch_[^_]+$', '');
  v_base := regexp_replace(v_base, '__(planner|partners|safety|conditions)$', '');
  select r.name into v_name from routes r where r.id = v_base;
  if v_name is null then select a.name into v_name from areas a where a.id = v_base; end if;
  return coalesce(v_name, 'a discussion');
end;
$$;
revoke all on function public.push_comment_place(text) from public, anon, authenticated;

-- May this climber read this thread in the app? The comments policy's rule (0258), asked for someone other than the
-- caller: a group post's thread is its members'; every other thread is public.
create or replace function public.push_comment_readable_by(p_target text, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when p_target is null or p_target not like 'gp\_%' then true
    else exists (select 1 from group_posts p join group_members gm on gm.group_id = p.group_id
                  where p.id::text = substr(p_target, 4) and gm.user_id = p_user and gm.status = 'active')
  end;
$$;
revoke all on function public.push_comment_readable_by(text, uuid) from public, anon, authenticated;

-- What the lock screen quotes: the words, without the format bar's marks, one line, at most 80 characters.
create or replace function public.push_comment_preview(p_text text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when char_length(t) > 80 then left(t, 79) || '…' else t end
    from (select btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(p_text, ''),
                   '\[([^\]]*)\]\([^)]*\)', '\1', 'g'),   -- [words](address) -> words
                   '[*_~`>#]', '', 'g'),                    -- bold, italic, strike, code, quote, heading marks
                   '\s+', ' ', 'g')) as t) s;
$$;

create or replace function public.push_on_comment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_parent uuid;
  v_who    text;
  v_place  text;
  v_body   text;
  v_url    text;
  v_tag    text;
  m        record;
begin
  if to_regclass('public.push_subscriptions') is null then return null; end if;
  if new.deleted or new.moderation <> 'visible' then return null; end if;
  v_who := push_name(new.user_id);
  v_place := push_comment_place(new.target_id);
  v_body := 'On ' || v_place || ': ' || push_comment_preview(new.text);
  v_url := '?push=comment&id=' || new.id;
  v_tag := 'comment-' || left(new.target_id, 80);

  -- h. A reply: to the author of the comment answered.
  if new.parent_id is not null then
    select c.user_id into v_parent from comments c where c.id = new.parent_id and not c.deleted;
    if v_parent is not null and v_parent <> new.user_id and push_comment_readable_by(new.target_id, v_parent) then
      perform push_enqueue(v_parent, 'discussion', new.user_id, v_who || ' replied to you', v_body, v_url, v_tag);
    end if;
  end if;

  -- i. A mention: every climber whose @handle the words name (at most 10), once each, not the one just pushed above.
  for m in
    select distinct p.id
      from (select lower(rtrim(x[1], '.-')) as handle  -- "@sam." ends a sentence; the handle is sam
              from regexp_matches(coalesce(new.text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
             limit 10) t
      join profiles p on lower(p.username) = t.handle
     where p.id <> new.user_id and p.id is distinct from v_parent
  loop
    if push_comment_readable_by(new.target_id, m.id) then
      perform push_enqueue(m.id, 'discussion', new.user_id, v_who || ' mentioned you', v_body, v_url, v_tag);
    end if;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_comment skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_comment on public.comments;
create trigger push_on_comment after insert on public.comments for each row execute function public.push_on_comment();

commit;
