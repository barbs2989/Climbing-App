-- 0632: when a climber read a crew chat is the DATABASE's time, not the phone's (review, 2026-12-09).
--
-- markCrewRead (lib/db-messaging.js) writes crew_reads.last_read_at from the phone's own clock, and two things compare
-- it with server times: the unread count (crews_messages.created_at) and the crew-chat push rule (push_outbox.created_at,
-- 0600/0610). A phone clock running AHEAD put the read in the future, so every message buzzed and none counted as
-- unread; one running BEHIND could keep a shown push counting after the climber had read the chat.
--
-- A climber's own write (auth.uid() set, the app's path) is now stamped now(). A write with no signed-in caller (the
-- service role, a migration, a guard's fixture) keeps the time it gives.

create or replace function public.crew_reads_server_time() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null then
    new.last_read_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists crew_reads_server_time on public.crew_reads;
create trigger crew_reads_server_time before insert or update on public.crew_reads
  for each row execute function public.crew_reads_server_time();
