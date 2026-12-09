-- 0602: a climber's objectives are readable by that climber alone (owner, 2026-12-09).
--
-- 0031 opened `objectives` to every reader, signed in or not ("objectives public read", USING (true)), to back the
-- partner search's "N want this" count. An objective says where a climber means to go, and the open policy let
-- anyone holding the public key list every climber's objectives straight from the table: a climber who had turned
-- Discoverable off, and a climber the reader had been blocked by, included. The partner search itself never did
-- that (partners_by_objective and match_objectives_of_users test discoverable and the block), so the table was a
-- path around both.
--
-- Now:
--   * The public read policy is dropped. "users manage own objectives" (FOR ALL, own rows) still lets a climber
--     read, save and remove their own.
--   * The count moves behind objective_counts(route ids): numbers only, never who. It counts every climber who
--     saved the route, as the open read did, so the number on screen does not change.
--
-- Every other reader was checked before this was written: partners_by_objective, match_objectives_of_users,
-- route_stats, objective_private_logs, push_on_climb_log, push_fire_targets and push_fire_alert are all
-- SECURITY DEFINER, so none of them reads through the dropped policy.

begin;

drop policy if exists "objectives public read" on public.objectives;

create or replace function public.objective_counts(p_route_ids text[])
returns table(route_id text, n integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if coalesce(array_length(p_route_ids, 1), 0) > 500 then raise exception 'too many climbs'; end if;
  return query
    select o.route_id, count(*)::integer
      from objectives o
     where o.route_id = any(p_route_ids)
     group by o.route_id;
end;
$$;
revoke all on function public.objective_counts(text[]) from public;
grant execute on function public.objective_counts(text[]) to anon, authenticated, service_role;

commit;
