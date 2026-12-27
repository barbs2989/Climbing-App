-- 0697: a trip report's comments follow the report.
--
-- comment_target_readable() is the one rule behind who reads a comment thread and who may add to it (the read and
-- insert policies on `comments`; likes and reactions follow the comment). 0258 gave it the group post, 0621 the
-- group event. This gives a trip report's thread (`tr_` plus the report's id, lib/TripReport.jsx) its own case.
--
-- A `tr_` thread asks the question the report itself asks (the select policies on `climb_logs`): the reporter
-- always; anyone else only while the report is visible (or the reader is an admin), and then by its own setting:
-- public, the confirmed members of its crew, or the reporter's friends. A report set to private is its reporter's
-- alone. A `tr_` thread whose report does not exist answers no, as a group post's thread does once the post is gone.
--
-- Every other thread (a climb, an area, a pitch, a photo, a group post, a group event) is answered as before.
-- push_comment_readable_by() already asked this of a trip report for a named climber (phone alerts); this is the
-- same rule for the caller. Same signature, so the policies that call it need no change, and running this twice
-- leaves the same function.
create or replace function public.comment_target_readable(t text)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select case
    when t is null then true
    when t like 'gp\_%' then exists (
      select 1 from group_posts p
      where p.id::text = substr(t, 4) and is_group_member(p.group_id))
    when t like 'ge\_%' then exists (
      select 1 from group_events e
      where e.id::text = substr(t, 4) and can_read_group_event(e.id))
    when t like 'tr\_%' then exists (
      select 1 from climb_logs l
      where l.id::text = substr(t, 4)
        and (l.user_id = auth.uid()
             or ((l.moderation = 'visible' or is_admin(auth.uid()))
                 and (l.trip_report_visibility = 'public'
                      or (l.trip_report_visibility = 'crew' and l.crew_id in (
                            select cm.crew_id from crew_members cm
                            where cm.user_id = auth.uid() and cm.status = 'confirmed'))
                      or (l.trip_report_visibility = 'friends' and is_my_friend(l.user_id))))))
    else true
  end;
$function$;
