-- 0610: an unshown crew-chat push counts for 5 minutes, not 30 seconds (review, 2026-12-09).
--
-- 0600 counted, as a crew chat's one push, a push the phone SHOWED or one queued in the last 30 seconds. A phone with
-- no signal shows nothing, so for a climber out of range every crew message more than 30 s after the last queued a
-- new push: a busy chat could queue dozens an hour, use up the 60-an-hour cap (0598) that DMs, invites and proposed
-- days share, and arrive as a burst of buzzes when the signal came back.
--
-- Now an unshown push holds the chat for 5 minutes, so one chat queues at most about 12 an hour for a phone that is
-- away. send-push also sends each push with a Web Push Topic made from its tag (RFC 8030 5.4), so the push service
-- keeps only the NEWEST waiting push per chat: the phone wakes to one buzz, not a backlog. A push that was lost or
-- refused now silences the chat for at most 5 minutes; a shown one still holds until the chat is read.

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
                           and (po.shown_at is not null or po.created_at > now() - interval '5 minutes')) then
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

