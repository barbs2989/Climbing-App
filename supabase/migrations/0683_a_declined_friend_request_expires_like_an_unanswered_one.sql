-- 0683: a DECLINED friend request ends after 90 days, as an unanswered one does (Requests audit, 2026-12-25).
--
-- A decline is quiet: the climber who asked goes on seeing "Requested". 0267 clears a PENDING request once it is
-- 90 days old, and Requests says "unanswered friend requests expire after 90 days" -- but a declined row was never
-- cleared, so it stood as "Requested" for good. The one that never expired was therefore the one that was declined.
-- The app now drops both from the screen on the same day; this lets the next request replace the old row, which the
-- one-row-per-pair index would otherwise refuse. The only change from 0267 is the status test in the delete.

create or replace function guard_connection_request_rules() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pref  text;
  v_last  timestamptz;
begin
  -- An abandoned or declined request (90+ days old) in EITHER direction is cleared, not counted against anyone.
  -- The 21-day wait after a decline reads connection_events, not this row, so it still holds.
  perform set_config('app.expiring_request', 'on', true);
  delete from connections
   where least(requester, addressee) = least(new.requester, new.addressee)
     and greatest(requester, addressee) = greatest(new.requester, new.addressee)
     and status in ('pending', 'declined') and created_at < now() - interval '90 days';
  perform set_config('app.expiring_request', '', true);

  select requests_from into v_pref from profiles where id = new.addressee;
  if v_pref = 'nobody' then
    raise exception 'This climber isn’t accepting friend requests.';
  elsif v_pref = 'friends_of_friends' and not exists (
      select 1 from connections a join connections b
        on (case when a.requester = new.requester then a.addressee else a.requester end)
         = (case when b.requester = new.addressee then b.addressee else b.requester end)
       where a.status = 'accepted' and b.status = 'accepted'
         and (a.requester = new.requester or a.addressee = new.requester)
         and (b.requester = new.addressee or b.addressee = new.addressee)) then
    raise exception 'This climber only accepts friend requests from friends of their friends.';
  end if;

  select max(at) into v_last from connection_events
   where requester = new.requester and addressee = new.addressee and kind in ('withdrawn', 'declined')
     and at > now() - interval '21 days';
  if v_last is not null then
    raise exception 'You asked this climber recently — you can ask again after %.', to_char(v_last + interval '21 days', 'FMMonth FMDD');
  end if;

  if (select count(*) from connection_events
       where requester = new.requester and kind = 'requested' and at > now() - interval '7 days') >= 50 then
    raise exception 'You’ve sent a lot of friend requests this week — try again in a few days.';
  end if;
  return new;
end;
$$;
