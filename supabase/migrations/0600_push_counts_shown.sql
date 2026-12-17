-- 0600: a crew chat's "one push until you read it" counts only a push the phone SHOWED (owner, 2026-12-09).
--
-- Since 0562 the once-per-chat rule counted any QUEUED push. A push the phone never put on screen still used the chat's
-- one push: ClimbMatch open on another screen (the service worker hid it), a brand-new device that lost its first push,
-- a push service that refused it. Every later message in that chat then stayed silent until the climber opened it.
--
-- Now:
--   * Each queued push carries `ack`, a random token that send-push puts inside the encrypted payload. The phone's
--     service worker (public/sw.js), after SHOWING the push, posts { kind: "shown", id, ack } back to send-push,
--     which sets `shown_at`. Only that device ever saw the token, so nobody else can mark a row.
--   * A crew chat stays quiet only while a push about it was SHOWN since the climber last read it, or one was queued
--     in the last 30 seconds and its answer may still be on its way (two quick messages must not buzz twice).
--   * The same owner decision narrowed what the service worker hides: only a push about the chat already on screen.
--
-- Also (review 2026-12-09): push_on_crew_day and push_on_group_member skip ONE recipient that fails instead of
-- dropping everyone after it, as 0598 made the others do. A muted crew chat still hears a proposed day: muting
-- silences the conversation, and a proposed day is a plan that waits on your answer (owner, 2026-12-09).

alter table public.push_outbox add column if not exists ack uuid not null default gen_random_uuid();
alter table public.push_outbox add column if not exists shown_at timestamptz;

create or replace function public.push_on_crew_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m       record;
  v_who   text;
  v_place text;
  v_prev  text;
  v_tag   text := 'crewchat-' || new.crew_id;
begin
  if new.moderation <> 'visible' then return null; end if;
  v_who := push_name(new.user_id);
  v_place := push_crew_place(new.crew_id);
  v_prev := push_preview(new.body, new.image_url, new.video_path);
  for m in
    select cm.user_id, p.username,
           coalesce(cr.last_read_at, cm.confirmed_at, cm.joined_at, '-infinity'::timestamptz) as seen_to
      from crew_members cm
      join profiles p on p.id = cm.user_id
      left join crew_reads cr on cr.crew_id = cm.crew_id and cr.user_id = cm.user_id
     where cm.crew_id = new.crew_id and cm.status = 'confirmed' and cm.user_id <> new.user_id
  loop
    begin
      if push_muted(m.user_id, 'crew', new.crew_id) then continue; end if;
      if (coalesce(m.username, '') <> ''
            and coalesce(new.body, '') ~* ('(^|[^a-z0-9_])@' || regexp_replace(m.username, '([^a-zA-Z0-9_])', '\\\1', 'g') || '($|[^a-z0-9_])'))
         or not exists (select 1 from push_outbox po
                         where po.user_id = m.user_id and po.tag = v_tag and po.created_at > m.seen_to
                           and (po.shown_at is not null or po.created_at > now() - interval '30 seconds')) then
        perform push_enqueue(m.user_id, 'crew', new.user_id, v_who || ' in ' || v_place, v_prev,
                             '?push=crewchat&id=' || new.crew_id, v_tag);
      end if;
    exception when others then
      raise notice 'push_on_crew_message skipped one member: %', sqlerrm;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_message skipped: %', sqlerrm;
  return null;
end;
$$;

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
    v_actor := coalesce(nullif(new.date_proposers ->> d, '')::uuid, auth.uid(), new.created_by);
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
