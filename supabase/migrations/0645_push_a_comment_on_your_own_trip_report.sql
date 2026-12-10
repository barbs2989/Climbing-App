-- 0645 — A COMMENT ON YOUR OWN TRIP REPORT or logged climb, as a PHONE PUSH (owner, 2026-12-09: asked whether the
-- author hears when someone posts on their report's discussion, "i would like them to", then "do what you recommend").
--
-- The bell already said so ("X commented on your trip report", fetchCommentAlerts in lib/db-comments.js), but only to
-- a climber who opens the app. 0595 pushed the two comments that wait on YOU, a reply and an @mention, and kept "a new
-- comment in a thread you posted in" in the bell because a busy route would buzz. A comment on your own report is not
-- that: the report is yours, the thread exists because of it, and nobody else is asked. So:
--   j. someone commented on your trip report or logged climb -> discussion switch -> opens that thread
--
-- WHO. The author of the climb_logs row the thread hangs on ('tr_<id>'), for every comment there that is not their
-- own, top-level or a reply to somebody else. One push per comment per climber (the queue's key): when the comment
-- also answers their comment or names their @handle, they get that push ('reply' / 'mention'), not a second one.
--
-- EVERYTHING ELSE IS 0603-0634's, unchanged: queued, not pushed at insert; sent by push_comment_flush after the
-- screening wait, only while the comment is visible, not deleted, and its words are the ones queued (an edit gets its
-- own wait, at most three times); then push_enqueue's allow-list, device, block either way, restriction, the
-- Discussion switch and the hourly cap. One tag per thread, so several comments on one report replace each other on
-- the lock screen. The tap is '?push=comment&id=<comment id>', which the app already opens at the report.
--
-- The lock screen names the CLIMB the report is on ("On Liberty Ridge: ..."), which a climber with several reports
-- needs; a reply or a mention there keeps "On a trip report" (push_comment_place), since the reader is not its author.

begin;

alter table public.push_comment_pending drop constraint if exists push_comment_pending_kind_check;
alter table public.push_comment_pending add constraint push_comment_pending_kind_check
  check (kind in ('reply', 'mention', 'own'));

create or replace function public.push_on_comment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_parent uuid;
  v_owner  uuid;
  m        record;
begin
  if to_regclass('public.push_subscriptions') is null then return null; end if;
  if new.deleted or new.moderation <> 'visible' then return null; end if;

  -- h. A reply: to the author of the comment answered.
  if new.parent_id is not null then
    select c.user_id into v_parent from comments c where c.id = new.parent_id and not c.deleted;
    if v_parent is not null and v_parent <> new.user_id and push_comment_readable_by(new.target_id, v_parent) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, v_parent, 'reply', new.text) on conflict do nothing;
    end if;
  end if;

  -- i. A mention: every climber whose @handle the words name (at most 10), not the one just queued above.
  for m in
    select distinct p.id
      from (select lower(rtrim(x[1], '.-')) as handle  -- "@sam." ends a sentence; the handle is sam
              from regexp_matches(coalesce(new.text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
             limit 10) t
      join profiles p on lower(p.username) = t.handle
     where p.id <> new.user_id and p.id is distinct from v_parent
  loop
    if push_comment_readable_by(new.target_id, m.id) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, m.id, 'mention', new.text) on conflict do nothing;
    end if;
  end loop;

  -- j. A comment on YOUR trip report or logged climb: to its author, unless a reply or a mention above already
  --    queued them for this comment (the key is one row per comment per climber).
  if new.target_id like 'tr\_%' then
    select l.user_id into v_owner from climb_logs l where l.id::text = substr(new.target_id, 4);
    if v_owner is not null and v_owner <> new.user_id and push_comment_readable_by(new.target_id, v_owner) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, v_owner, 'own', new.text) on conflict do nothing;
    end if;
  end if;
  return null;
exception when others then
  raise notice 'push_on_comment skipped: %', sqlerrm;
  return null;
end;
$$;

-- The climb a trip report is on, for its author's lock screen. Null when the row or its route is gone.
create or replace function public.push_report_climb(p_target text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select r.name from climb_logs l join routes r on r.id = l.route_id where l.id::text = substr(coalesce(p_target, ''), 4);
$$;
revoke all on function public.push_report_climb(text) from public, anon, authenticated;

-- 0634's flush, with the third kind: its title, its place, and an edit re-queues it as a reply's does (it does not
-- depend on what the words say).
create or replace function public.push_comment_flush(p_min_age interval default interval '45 seconds')
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r     record;
  v_n   integer := 0;
  v_who text;
begin
  delete from push_comment_pending where first_at < now() - interval '1 day';
  for r in
    select q.comment_id, q.user_id, q.kind, q.text_snapshot, q.first_at, q.requeues,
           c.user_id as author, c.text, c.target_id, c.deleted, c.moderation
      from push_comment_pending q
      left join comments c on c.id = q.comment_id
     where q.created_at <= now() - p_min_age
     order by q.created_at
     limit 500
       for update of q skip locked
  loop
    delete from push_comment_pending where comment_id = r.comment_id and user_id = r.user_id;
    if not found then continue; end if;
    begin
      if r.author is null or r.deleted or r.moderation <> 'visible' or not push_comment_readable_by(r.target_id, r.user_id) then
        continue;
      end if;
      if r.text_snapshot is distinct from r.text then
        -- Edited since it was queued: the new words get their own wait and screening -- at most three times.
        if r.requeues < 3 and (r.kind in ('reply', 'own') or push_comment_names(r.text, r.user_id)) then
          insert into push_comment_pending (comment_id, user_id, kind, text_snapshot, first_at, requeues)
          values (r.comment_id, r.user_id, r.kind, r.text, r.first_at, r.requeues + 1)
          on conflict do nothing;
        end if;
        continue;
      end if;
      v_who := push_name(r.author);
      if push_enqueue(r.user_id, 'discussion', r.author,
                      v_who || case r.kind when 'reply' then ' replied to you'
                                           when 'own' then ' commented on your trip report'
                                           else ' mentioned you' end,
                      'On ' || case when r.kind = 'own' then coalesce(push_report_climb(r.target_id), 'your trip report')
                                    else push_comment_place(r.target_id) end
                            || ': ' || push_comment_preview(r.text),
                      '?push=comment&id=' || r.comment_id, 'comment-' || left(r.target_id, 80)) then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise notice 'push_comment_flush skipped one: %', sqlerrm;
    end;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.push_comment_flush(interval) from public, anon, authenticated;

commit;
