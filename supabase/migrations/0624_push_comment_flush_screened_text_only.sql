-- 0624 — Review of 0608 (owner, 2026-12-09: "audit test and review again").
--
-- 1. THE SNAPSHOT COULD PUSH WORDS THE MODEL NEVER JUDGED. The screening model reads a comment's CURRENT text by id
--    (0265). An author who edited within a second or two had only the edited text screened — and 0608 then pushed the
--    ORIGINAL words, unscreened; and words an author removed (a phone number, the @mention itself) still reached a lock
--    screen. Now a queued push goes out only while its snapshot still IS the comment's text. When the text has changed,
--    the push is queued again with the NEW text and a NEW 45-second wait (the edit is re-screened, 0265's UPDATE
--    triggers) — a mention only if the edited words still name that climber.
-- 2. ONE BAD ROW STOPPED EVERY COMMENT PUSH. 0608 moved the readability check outside the per-row exception block, so a
--    row whose check raised aborted the whole flush — rolling back every delete, the 1-day sweep included — and the same
--    row raised again every minute. The delete stays outside (a failing row is dropped, not retried); the check, the
--    re-queue and the enqueue are inside the block again.
-- 3. A HELD GROUP POST'S AUTHOR can still open it (0263's restrictive policy lets the author read), so they are pushed
--    replies and mentions on their own post, as a held trip report's author already was.

begin;

create or replace function public.push_comment_readable_by(p_target text, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_log record;
begin
  if p_target is null then return true; end if;
  if p_target like 'gp\_%' then
    return exists (select 1 from group_posts p
                    where p.id::text = substr(p_target, 4)
                      and (p.author = p_user
                           or (p.moderation = 'visible'
                               and exists (select 1 from group_members gm where gm.group_id = p.group_id
                                            and gm.user_id = p_user and gm.status = 'active'))));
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

-- Does this text still @name this climber? The handle rule of push_on_comment (0595/0608), for one climber.
create or replace function public.push_comment_names(p_text text, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
      from regexp_matches(coalesce(p_text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
      join profiles p on lower(p.username) = lower(rtrim(x[1], '.-'))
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
    -- Taken by THIS flush only if this delete removed it; outside the block below, so a failing row is dropped.
    delete from push_comment_pending where comment_id = r.comment_id and user_id = r.user_id;
    if not found then continue; end if;
    begin
      if r.author is null or r.deleted or r.moderation <> 'visible' or not push_comment_readable_by(r.target_id, r.user_id) then
        continue;
      end if;
      if r.text_snapshot is distinct from r.text then
        -- Edited since it was queued: the words now on the comment get their own wait (and their own screening).
        if r.kind = 'reply' or push_comment_names(r.text, r.user_id) then
          insert into push_comment_pending (comment_id, user_id, kind, text_snapshot) values (r.comment_id, r.user_id, r.kind, r.text)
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
