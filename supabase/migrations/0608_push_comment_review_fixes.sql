-- 0608 — Review of 0603 (owner, 2026-12-09: "audit test and review").
--
-- 1. AN EDIT COULD SKIP THE SCREENING WAIT. The flush pushed the comment's CURRENT text; an author who edited inside the
--    45 seconds had the edited words pushed before the screening model (which re-screens edits too, 0265's triggers fire
--    on UPDATE) answered. The queue now keeps the text AS QUEUED (text_snapshot) and the flush pushes that: the words
--    that had their 45 seconds. An edit the model then holds drops the push (moderation is read at flush, as before).
-- 2. A TAKEN-DOWN TRIP REPORT or GROUP POST still pushed: push_comment_readable_by followed the readers' rules but not
--    the RESTRICTIVE "moderation hides taken-down content" policies. A held or removed report reaches only its author;
--    a held or removed group post nobody.
-- 3. TWO FLUSHES AT ONCE could both push one row (a hand-run flush overlapping pg_cron's). Rows are taken with
--    FOR UPDATE SKIP LOCKED, and a row is pushed only by the flush whose DELETE removed it.
-- 4. A ROW WHOSE PUSH RAISED was retried every minute for a day: the per-row exception block also rolled back its
--    DELETE. The delete now sits outside that block, so a failing row is dropped, not repeated.

begin;

alter table public.push_comment_pending add column if not exists text_snapshot text;

create or replace function public.push_comment_readable_by(p_target text, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_log record;
begin
  if p_target is null then return true; end if;
  if p_target like 'gp\_%' then
    return exists (select 1 from group_posts p join group_members gm on gm.group_id = p.group_id
                    where p.id::text = substr(p_target, 4) and p.moderation = 'visible'
                      and gm.user_id = p_user and gm.status = 'active');
  end if;
  if p_target like 'tr\_%' then
    select l.user_id, l.trip_report_visibility, l.crew_id, l.moderation into v_log from climb_logs l where l.id::text = substr(p_target, 4);
    if not found then return false; end if;
    if v_log.user_id = p_user then return true; end if;        -- its author always reads it, taken down or not
    if v_log.moderation <> 'visible' then return false; end if;
    return v_log.trip_report_visibility = 'public'
        or (v_log.trip_report_visibility = 'crew' and v_log.crew_id is not null
            and exists (select 1 from crew_members cm where cm.crew_id = v_log.crew_id and cm.user_id = p_user and cm.status = 'confirmed'))
        or (v_log.trip_report_visibility = 'friends' and are_friends(p_user, v_log.user_id));
  end if;
  return true;
end;
$$;
revoke all on function public.push_comment_readable_by(text, uuid) from public, anon, authenticated;

create or replace function public.push_on_comment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_parent uuid;
  m        record;
begin
  if to_regclass('public.push_subscriptions') is null then return null; end if;
  if new.deleted or new.moderation <> 'visible' then return null; end if;

  if new.parent_id is not null then
    select c.user_id into v_parent from comments c where c.id = new.parent_id and not c.deleted;
    if v_parent is not null and v_parent <> new.user_id and push_comment_readable_by(new.target_id, v_parent) then
      insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (new.id, v_parent, 'reply', new.text) on conflict do nothing;
    end if;
  end if;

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
  return null;
exception when others then
  raise notice 'push_on_comment skipped: %', sqlerrm;
  return null;
end;
$$;

create or replace function public.push_comment_flush(p_min_age interval default interval '45 seconds')
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r     record;
  v_n   integer := 0;
  v_who text;
begin
  delete from push_comment_pending where created_at < now() - interval '1 day';
  for r in
    select q.comment_id, q.user_id, q.kind, q.text_snapshot, c.user_id as author, c.text, c.target_id, c.deleted, c.moderation
      from push_comment_pending q
      left join comments c on c.id = q.comment_id
     where q.created_at <= now() - p_min_age
     order by q.created_at
     limit 500
       for update of q skip locked
  loop
    -- Taken by THIS flush only if this delete removed it; outside the block below, so a failing push is not retried.
    delete from push_comment_pending where comment_id = r.comment_id and user_id = r.user_id;
    if not found then continue; end if;
    if r.author is null or r.deleted or r.moderation <> 'visible' or not push_comment_readable_by(r.target_id, r.user_id) then
      continue;
    end if;
    begin
      v_who := push_name(r.author);
      if push_enqueue(r.user_id, 'discussion', r.author,
                      v_who || case when r.kind = 'reply' then ' replied to you' else ' mentioned you' end,
                      'On ' || push_comment_place(r.target_id) || ': ' || push_comment_preview(coalesce(r.text_snapshot, r.text)),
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
