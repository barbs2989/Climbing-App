-- 0635 (written as 0633; renumbered to run AFTER 0634, which redefined push_comment_readable_by without the
-- event-thread branch and would have undone it): two lock-screen leaks the whole-feature push review found (2026-12-10).
--
-- 1. A PRIVATE GROUP'S EVENT THREAD reached climbers who cannot read it. 0621 made event threads ('ge_<event id>')
--    comments readable only where the event is, but push_comment_readable_by (0624) never learned the prefix and fell
--    through to "readable": an @mention in a private group's event thread put up to 80 characters of it on the lock
--    screen of a climber outside the group. It now asks can_read_group_event's rule for the recipient: an active member
--    of the event's group, or invited to the event.
--
-- 2. A PROPOSED DAY could be pushed IN SOMEONE ELSE'S NAME. push_on_crew_day named the actor from
--    crews.date_proposers, which the organiser can write directly with any id; the block / restriction test then
--    checked that climber instead of the organiser, so a member who had blocked the organiser still got the push,
--    under a friend's name. The actor is now the writer (auth.uid()), falling back to the recorded proposer only for
--    a write with no signed-in caller. A value that is not a uuid no longer throws away the push for everyone.
--
-- 3. Repeat requests: see push_sent_lately below.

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
  -- 0621's event threads: readable where the event is (can_read_group_event's rule, asked for the recipient).
  if p_target like 'ge\_%' then
    return exists (select 1 from group_events e
                    where e.id::text = substr(p_target, 4)
                      and (exists (select 1 from group_members gm where gm.group_id = e.group_id
                                    and gm.user_id = p_user and gm.status = 'active')
                           or exists (select 1 from group_event_invites i where i.event_id = e.id and i.invitee = p_user)));
  end if;
  return true;
end;
$$;
revoke all on function public.push_comment_readable_by(text, uuid) from public, anon, authenticated;

create or replace function public.push_on_crew_day() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d       text;
  v_actor uuid;
  v_place text;
  v_label text;
  r       record;
begin
  if new.dismissed or new.agreed_date is not null or jsonb_typeof(new.dates) <> 'array' then return null; end if;
  for d in
    select x from jsonb_array_elements_text(new.dates) x
    except
    select y from jsonb_array_elements_text(case when jsonb_typeof(old.dates) = 'array' then old.dates else '[]'::jsonb end) y
  loop
    if d !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
    -- WHO PROPOSED IT is whoever is writing (auth.uid()); date_proposers is only a convention the organiser could
    -- fill with anyone's id (0635). Without a signed-in writer (the service role), the recorded proposer, if it is a uuid.
    v_actor := coalesce(auth.uid(),
                        case when (new.date_proposers ->> d) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                             then (new.date_proposers ->> d)::uuid end,
                        new.created_by);
    v_place := coalesce(v_place, push_crew_place(new.id));
    v_label := to_char(d::date, 'Dy, Mon FMDD');
    for r in
      select cm.user_id as uid from crew_members cm where cm.crew_id = new.id and cm.status = 'confirmed'
      union
      select new.created_by where new.created_by is not null
    loop
      begin
        perform push_enqueue(r.uid, 'crew', v_actor, push_name(v_actor),
                             'Proposed ' || v_label || ' for the ' || v_place || ' crew. Can you make it?',
                             '?push=crew&id=' || new.id, 'cday-' || new.id);
      exception when others then
        raise notice 'push_on_crew_day skipped one member: %', sqlerrm;
      end;
    end loop;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_day skipped: %', sqlerrm;
  return null;
end;
$$;


-- 3. A REQUEST THE REQUESTER CAN TAKE BACK AND SEND AGAIN buzzed every time: a friend request, a request to join a
--    crew or a group can be withdrawn and re-sent at will, and each one pushed (up to the 60-an-hour cap, past the
--    phone's one-buzz-a-minute). Each now pushes at most once a day per requester and target; the request itself
--    still lands in Requests every time.
create or replace function public.push_sent_lately(p_user uuid, p_tag text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from push_outbox where user_id = p_user and tag = left(p_tag, 100) and created_at > now() - interval '1 day');
$$;
revoke all on function public.push_sent_lately(uuid, text) from public, anon, authenticated;

create or replace function public.push_on_connection() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending')
     and not push_sent_lately(new.addressee, 'freq-' || new.requester) then
    perform push_enqueue(new.addressee, 'requests', new.requester, push_name(new.requester), 'Sent you a friend request',
                         '?push=requests', 'freq-' || new.requester);
  end if;
  return null;
exception when others then
  raise notice 'push_on_connection skipped: %', sqlerrm;
  return null;
end;
$$;

create or replace function public.push_on_crew_member() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  if new.status = 'invited' then
    perform push_enqueue(new.user_id, 'crew', new.invited_by, push_name(new.invited_by),
                         'Invited you to the ' || push_crew_place(new.crew_id) || ' crew', '?push=requests', 'cinv-' || new.crew_id);
  elsif new.status = 'pending' then
    select created_by into v_org from crews where id = new.crew_id;
    if push_sent_lately(v_org, 'cjoin-' || new.crew_id || '-' || new.user_id) then return null; end if;
    perform push_enqueue(v_org, 'crew', new.user_id, push_name(new.user_id),
                         'Asked to join your ' || push_crew_place(new.crew_id) || ' crew', '?push=crew&id=' || new.crew_id,
                         'cjoin-' || new.crew_id || '-' || new.user_id);
  end if;
  return null;
exception when others then
  raise notice 'push_on_crew_member skipped: %', sqlerrm;
  return null;
end;
$$;

create or replace function public.push_on_group_member() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text;
  r      record;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  if new.status not in ('invited', 'pending') then return null; end if;
  select name into v_name from groups where id = new.group_id and moderation = 'visible';
  if v_name is null then return null; end if;
  if new.status = 'invited' then
    perform push_enqueue(new.user_id, 'requests', new.invited_by, push_name(new.invited_by),
                         'Invited you to join ' || v_name, '?push=requests', 'ginv-' || new.group_id);
  else
    for r in select gm.user_id as uid from group_members gm
              where gm.group_id = new.group_id and gm.status = 'active' and gm.role in ('owner', 'moderator')
    loop
      begin
        if push_sent_lately(r.uid, 'gjoin-' || new.group_id || '-' || new.user_id) then continue; end if;
        perform push_enqueue(r.uid, 'requests', new.user_id, push_name(new.user_id),
                             'Asked to join ' || v_name, '?push=requests', 'gjoin-' || new.group_id || '-' || new.user_id);
      exception when others then
        raise notice 'push_on_group_member skipped one owner: %', sqlerrm;
      end;
    end loop;
  end if;
  return null;
exception when others then
  raise notice 'push_on_group_member skipped: %', sqlerrm;
  return null;
end;
$$;
