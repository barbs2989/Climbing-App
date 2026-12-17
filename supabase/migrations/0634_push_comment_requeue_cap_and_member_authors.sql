-- 0634 — Review of 0624 (owner, 2026-12-09/10: "review again").
--
-- 1. A FORMER MEMBER heard their old group. 0624 let a group post's AUTHOR be pushed on their own post even when held —
--    and the author branch skipped the active-membership test, so an author who had left or been removed got lock-screen
--    previews from a group they can no longer read (group_posts is members-only, 0230). Now the author exception lifts
--    only the MODERATION filter: everyone pushed on a group post's thread is an active member.
-- 2. EDITS COULD PUT A PUSH OFF FOREVER. Each re-queue (0624) restarted the 45-second wait AND the 1-day sweep. The queue
--    now keeps when a push was FIRST queued (first_at) and how often it was re-queued: a push edited out from under the
--    flush more than three times is dropped, and the sweep counts from the first queueing.
-- 3. The re-queue test of a mention (push_comment_names) read EVERY @handle in the edited words; push_on_comment reads
--    the first ten. It now reads the first ten too, so an edit cannot reach a climber the insert would not have.

begin;

alter table public.push_comment_pending add column if not exists first_at timestamptz not null default now();
alter table public.push_comment_pending add column if not exists requeues integer not null default 0;

create or replace function public.push_comment_readable_by(p_target text, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_log record;
begin
  if p_target is null then return true; end if;
  if p_target like 'gp\_%' then
    return exists (select 1 from group_posts p
                    where p.id::text = substr(p_target, 4)
                      and (p.moderation = 'visible' or p.author = p_user)   -- the author still reads a held post (0263)
                      and exists (select 1 from group_members gm where gm.group_id = p.group_id
                                   and gm.user_id = p_user and gm.status = 'active'));  -- but only a MEMBER reads the group
  end if;
  if p_target like 'tr\_%' then
    select l.user_id, l.trip_report_visibility, l.crew_id, l.moderation into v_log from climb_logs l where l.id::text = substr(p_target, 4);
    if not found then return false; end if;
    if v_log.user_id = p_user then return true; end if;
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

-- Does this text still @name this climber, among its FIRST TEN handles (push_on_comment's rule)?
create or replace function public.push_comment_names(p_text text, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
      from (select lower(rtrim(x[1], '.-')) as handle
              from regexp_matches(coalesce(p_text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
             limit 10) t
      join profiles p on lower(p.username) = t.handle
     where p.id = p_user);
$$;
revoke all on function public.push_comment_names(text, uuid) from public, anon, authenticated;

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
        if r.requeues < 3 and (r.kind = 'reply' or push_comment_names(r.text, r.user_id)) then
          insert into push_comment_pending (comment_id, user_id, kind, text_snapshot, first_at, requeues)
          values (r.comment_id, r.user_id, r.kind, r.text, r.first_at, r.requeues + 1)
          on conflict do nothing;
        end if;
        continue;
      end if;
      v_who := push_name(r.author);
      if push_enqueue(r.user_id, 'discussion', r.author,
                      v_who || case when r.kind = 'reply' then ' replied to you' else ' mentioned you' end,
                      'On ' || push_comment_place(r.target_id) || ': ' || push_comment_preview(r.text),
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
