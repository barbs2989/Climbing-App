-- A group membership stays with its group and its climber.
--
-- crew_members has had this lock since crew_members_lock_identity(); group_members gets the same one. Accepting an
-- invite, approving a request and changing a role change what a membership IS, never whose it is or where: the group,
-- the climber and who invited them are fixed once the row exists. The app never changes them (lib/db-groups.js), and
-- the server's own functions, which do not run as the caller, are not affected.

begin;

create or replace function public.group_members_lock_identity()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
begin
  if current_user in ('authenticated', 'anon')
     and (new.group_id is distinct from old.group_id
          or new.user_id is distinct from old.user_id
          or new.invited_by is distinct from old.invited_by) then
    raise exception 'that part of a group membership cannot be changed' using errcode = '42501';
  end if;
  return new;
end $function$;

drop trigger if exists group_members_lock_identity on public.group_members;
create trigger group_members_lock_identity before update on public.group_members
  for each row execute function public.group_members_lock_identity();

commit;
