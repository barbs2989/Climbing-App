-- 0615: a climber's objectives are readable by that climber alone (owner, 2026-12-09).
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
--   * A climber's PROFILE lists their objectives (FullProfile's Objectives tab, and the "you both want" box).
--     It read the table directly for the climber being viewed, so the dropped policy would have emptied it for
--     everybody, as a 200 with no rows. objectives_of_user(climber) is its door: your own list always; another
--     climber's only when they have not blocked you AND (they are discoverable OR they are your friend). Signed
--     out, a discoverable climber's. That is the partner search's rule plus friends, so the Discoverable switch
--     and a block now bind this screen as they bind the search.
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

create or replace function public.objectives_of_user(p_user uuid)
returns table(route_id text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.route_id, o.created_at
    from objectives o
    join profiles p on p.id = o.user_id
   where o.user_id = p_user
     and (p_user = auth.uid()
          or (not profile_owner_blocked_me(p.id)
              and (p.discoverable = true or (auth.uid() is not null and is_my_friend(p.id)))))
   order by o.created_at desc;
$$;
revoke all on function public.objectives_of_user(uuid) from public;
grant execute on function public.objectives_of_user(uuid) to anon, authenticated, service_role;

commit;
